import { isValidObjectId } from "mongoose";
import Tenancy from "../model/tenancy.model.js";
import TenancyDocument from "../model/tenancyDocument.model.js";
import Listing from "../model/listing.model.js";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";
import { findTenancyForUser, toId } from "../utils/access.js";
import { detectImageType } from "../utils/mediaStorage.js";

const clean = (value) => typeof value === "string" ? value.trim() : "";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const listingFields = "name address location images";
const participantFields = "username email phone";

const dayOnly = (value) => {
  const date = new Date(value);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

const nextDueDate = (tenancy) => {
  const from = new Date(Math.max(dayOnly(new Date()), dayOnly(tenancy.startDate)));
  const day = Math.trunc(Math.min(Math.max(tenancy.dueDay || 1, 1), 28));
  const due = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), day));
  if (due < from) due.setUTCMonth(due.getUTCMonth() + 1);
  return !tenancy.endDate || due <= dayOnly(tenancy.endDate) ? due : undefined;
};

const withRentDue = (tenancy, shared = []) => {
  const { documents = [], activeKey: _, ...payload } = tenancy.toObject();
  const legacy = documents.map(({ _id, name, uploadedAt }) => ({ _id, name, uploadedAt, available: false }));
  return {
    ...payload,
    documents: [...shared, ...legacy],
    ...(tenancy.status === "active" && { nextRentDue: nextDueDate(tenancy) }),
  };
};

const dateValue = (value) => {
  if (!value) return undefined;
  if (!(value instanceof Date) && typeof value !== "string") throw errorHandler(400, "Enter valid dates");
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || (/^\d{4}-\d{2}-\d{2}$/.test(value) && date.toISOString().slice(0, 10) !== value)) {
    throw errorHandler(400, "Enter valid dates");
  }
  return date;
};

const rentalTerms = (input) => {
  const rentAmount = Number(input.rentAmount);
  const dueDay = Number(input.dueDay ?? 1);
  const currency = clean(input.currency).toUpperCase() || "USD";
  const unitLabel = clean(input.unitLabel);
  const startDate = dateValue(input.startDate) || dayOnly(new Date());
  const endDate = dateValue(input.endDate);
  if (!Number.isFinite(rentAmount) || rentAmount <= 0) throw errorHandler(400, "Monthly rent must be greater than 0");
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) throw errorHandler(400, "Choose a rent due day between 1 and 28");
  if (!/^[A-Z]{3}$/.test(currency)) throw errorHandler(400, "Choose a valid currency");
  if (unitLabel.length > 120) throw errorHandler(400, "Use up to 120 characters for the unit label");
  if (endDate && endDate < startDate) throw errorHandler(400, "The end date cannot be before the start date");
  return { rentAmount, dueDay, currency, unitLabel, startDate, endDate };
};

const activeKey = (listingRef, tenantRef) => toId(listingRef) + ":" + toId(tenantRef);
const existingActive = (listingRef, tenantRef) => Tenancy.exists({ listingRef, tenantRef, status: "active" });
const duplicateError = () => errorHandler(409, "This tenant already has an active tenancy for this property");

export const createTenancy = async (req, res, next) => {
  try {
    const body = req.body ?? {};
    if (!isValidObjectId(body.listingId)) return next(errorHandler(400, "Choose one of your rental properties"));
    const listing = await Listing.findById(body.listingId).select("userRef type");
    if (!listing) return next(errorHandler(404, "Listing not found"));
    if (req.authUser.role !== "admin" && toId(listing.userRef) !== req.user.id) {
      return next(errorHandler(403, "You can only rent out your own property"));
    }
    if (listing.type !== "rent") return next(errorHandler(400, "Only rental listings can have a tenancy"));

    const email = clean(body.tenantEmail).toLowerCase();
    if (!EMAIL_PATTERN.test(email)) return next(errorHandler(400, "Enter the tenant’s account email"));
    const terms = rentalTerms(body);
    const tenant = await User.findOne({ email, status: { $ne: "disabled" } }).select("_id");
    if (!tenant) return next(errorHandler(404, "Ask the tenant to create an active account with that email first"));
    if (toId(tenant._id) === toId(listing.userRef)) return next(errorHandler(400, "You cannot rent to yourself"));
    await Tenancy.init();
    if (await existingActive(listing._id, tenant._id)) return next(duplicateError());

    const tenancy = await Tenancy.create({
      ...terms, listingRef: listing._id, ownerRef: listing.userRef, tenantRef: tenant._id,
      activeKey: activeKey(listing._id, tenant._id),
    });
    res.status(201).json(withRentDue(tenancy));
  } catch (err) {
    next(err.code === 11000 ? duplicateError() : err);
  }
};

export const getMyTenancies = async (req, res, next) => {
  try {
    const tenancies = await Tenancy.find({ tenantRef: req.user.id })
      .sort({ status: 1, createdAt: -1 }).select("-documents")
      .populate("listingRef", listingFields).populate("ownerRef", participantFields);
    res.status(200).json({ tenancies: tenancies.map((tenancy) => withRentDue(tenancy)) });
  } catch (err) {
    next(err);
  }
};

export const getOwnedTenancies = async (req, res, next) => {
  try {
    const tenancies = await Tenancy.find({ ownerRef: req.user.id })
      .sort({ status: 1, createdAt: -1 }).select("-documents")
      .populate("listingRef", listingFields).populate("tenantRef", participantFields);
    res.status(200).json({ tenancies: tenancies.map((tenancy) => withRentDue(tenancy)) });
  } catch (err) {
    next(err);
  }
};

export const getTenancy = async (req, res, next) => {
  try {
    const tenancy = await findTenancyForUser(req.params.id, req.authUser);
    if (!tenancy) return next(errorHandler(404, "Tenancy not found"));
    await tenancy.populate([
      { path: "listingRef", select: listingFields },
      { path: "tenantRef", select: participantFields },
      { path: "ownerRef", select: participantFields },
    ]);
    const documents = await TenancyDocument.find({ tenancyRef: tenancy._id })
      .sort({ createdAt: -1 }).select("name contentType createdAt").lean();
    const shared = documents.map(({ _id, name, contentType, createdAt }) => ({
      _id, name, contentType, uploadedAt: createdAt, available: true,
    }));
    res.status(200).json(withRentDue(tenancy, shared));
  } catch (err) {
    next(err);
  }
};

export const requireTenancyManager = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) return next(errorHandler(404, "Tenancy not found"));
    const query = { _id: req.params.id };
    if (req.authUser.role !== "admin") query.ownerRef = req.user.id;
    const tenancy = await Tenancy.findOne(query);
    if (!tenancy) return next(errorHandler(404, "Tenancy not found"));
    req.managedTenancy = tenancy;
    next();
  } catch (err) {
    next(err);
  }
};

export const updateTenancy = async (req, res, next) => {
  try {
    const tenancy = req.managedTenancy;
    const { status: requestedStatus = tenancy.status, reviewedUpdatedAt, ...changes } = req.body ?? {};
    const status = clean(requestedStatus).toLowerCase();
    if (!["active", "ended"].includes(status)) return next(errorHandler(400, "Choose active or ended"));
    if (reviewedUpdatedAt !== undefined && reviewedUpdatedAt !== tenancy.updatedAt?.toISOString()) {
      return next(errorHandler(409, "The tenancy changed. Reload it before saving again"));
    }
    const { endDate, ...terms } = rentalTerms({ ...tenancy.toObject(), ...changes });
    const set = { ...terms, status };
    const unset = {};
    if (endDate) set.endDate = endDate;
    else unset.endDate = 1;

    if (status === "active" && tenancy.status === "ended") {
      await Tenancy.init();
      if (await existingActive(tenancy.listingRef, tenancy.tenantRef)) return next(duplicateError());
      set.activeKey = activeKey(tenancy.listingRef, tenancy.tenantRef);
    }
    if (status === "ended") unset.activeKey = 1;

    const updated = await Tenancy.findOneAndUpdate(
      { _id: tenancy._id, updatedAt: tenancy.updatedAt },
      { $set: set, $unset: unset },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated) return next(errorHandler(409, "The tenancy changed. Reload it before saving again"));
    res.status(200).json(withRentDue(updated));
  } catch (err) {
    next(err.code === 11000 ? duplicateError() : err);
  }
};

export const addTenancyDocument = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file?.buffer?.length) return next(errorHandler(400, "Choose a PDF, PNG, or JPG document"));
    const bytes = file.buffer;
    const isPdf = bytes.subarray(0, 5).toString() === "%PDF-";
    const type = isPdf ? { mime: "application/pdf", ext: "pdf" } : detectImageType(bytes);
    if (!type || !["pdf", "png", "jpg"].includes(type.ext)) {
      return next(errorHandler(400, "Choose a valid PDF, PNG, or JPG document"));
    }

    const name = clean(req.body?.name) || clean(file.originalname);
    if (!name || name.length > 160) return next(errorHandler(400, "Use a document name of up to 160 characters"));
    const filename = (name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\.(pdf|png|jpe?g)$/i, "") || "document") + "." + type.ext;
    const document = await TenancyDocument.create({
      tenancyRef: req.managedTenancy._id, name, filename, contentType: type.mime, data: bytes,
    });
    res.status(201).json({
      _id: document._id, name: document.name, contentType: document.contentType, uploadedAt: document.createdAt, available: true,
    });
  } catch (err) {
    next(err);
  }
};

export const downloadTenancyDocument = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.documentId)) return next(errorHandler(404, "Document not found"));
    const tenancy = await findTenancyForUser(req.params.id, req.authUser);
    if (!tenancy) return next(errorHandler(404, "Document not found"));
    const file = await TenancyDocument.findOne({ _id: req.params.documentId, tenancyRef: tenancy._id }).select("+data");
    if (!file) return next(errorHandler(404, "Document not found"));
    res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    res.attachment(file.filename).type(file.contentType).send(Buffer.from(file.data));
  } catch (err) {
    next(err);
  }
};

export const removeTenancyDocument = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    if (!isValidObjectId(documentId)) return next(errorHandler(404, "Document not found"));
    const tenancyRef = req.managedTenancy._id;
    const file = await TenancyDocument.deleteOne({ _id: documentId, tenancyRef });
    if (!file.deletedCount) {
      const legacy = await Tenancy.updateOne({ _id: tenancyRef, "documents._id": documentId }, {
        $pull: { documents: { _id: documentId } },
      });
      if (!legacy.matchedCount) return next(errorHandler(404, "Document not found"));
    }
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};
