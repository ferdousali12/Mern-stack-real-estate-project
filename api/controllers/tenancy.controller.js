import { isValidObjectId } from "mongoose";
import Tenancy from "../model/tenancy.model.js";
import Listing from "../model/listing.model.js";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";
import { toId } from "../utils/access.js";

const normalizeText = (value) =>
  typeof value === "string" ? value.trim() : "";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const nextDueDate = (dueDay, startDate) => {
  const now = new Date();
  const start = startDate ? new Date(startDate) : now;
  const day = Math.min(Math.max(Number(dueDay) || 1, 1), 28);

  let due = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day));
  if (due < start) {
    due = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), day));
  }
  if (due.getTime() < Date.now()) {
    due = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, day));
  }
  return due;
};

const withRentDue = (tenancy) => {
  const payload = tenancy.toObject ? tenancy.toObject() : tenancy;
  if (tenancy.status === "active") {
    payload.nextRentDue = nextDueDate(tenancy.dueDay, tenancy.startDate);
  }
  return payload;
};

const loadTenancy = async (id, user) => {
  if (!isValidObjectId(id)) return null;
  const tenancy = await Tenancy.findById(id)
    .populate("listingRef", "name address location images")
    .populate("tenantRef", "username email phone")
    .populate("ownerRef", "username email phone");
  if (!tenancy) return null;

  const allowed =
    user.role === "admin" ||
    toId(tenancy.tenantRef?._id) === toId(user._id) ||
    toId(tenancy.ownerRef?._id) === toId(user._id);

  return allowed ? tenancy : null;
};

export const createTenancy = async (req, res, next) => {
  try {
    const email = normalizeText(req.body.tenantEmail).toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      return next(errorHandler(400, "Enter the tenant's account email"));
    }

    const tenant = await User.findOne({ email });
    if (!tenant) {
      return next(
        errorHandler(
          404,
          "No account uses that email yet. Ask the tenant to create a free account first.",
        ),
      );
    }
    if (toId(tenant._id) === toId(req.user.id)) {
      return next(errorHandler(400, "You cannot rent to yourself"));
    }

    if (!isValidObjectId(req.body.listingId)) {
      return next(errorHandler(400, "Choose one of your properties"));
    }

    const listing = await Listing.findById(req.body.listingId).select(
      "name userRef type",
    );
    if (!listing) return next(errorHandler(404, "Listing not found"));

    if (
      req.authUser.role !== "admin" &&
      toId(listing.userRef) !== toId(req.user.id)
    ) {
      return next(errorHandler(403, "You can only rent out your own property"));
    }

    if (listing.type !== "rent") {
      return next(errorHandler(400, "Only rental listings can have a tenancy"));
    }

    const rentAmount = Number(req.body.rentAmount);
    if (!Number.isFinite(rentAmount) || rentAmount <= 0) {
      return next(errorHandler(400, "Monthly rent must be greater than 0"));
    }

    const duplicate = await Tenancy.findOne({
      listingRef: listing._id,
      tenantRef: tenant._id,
      status: "active",
    });
    if (duplicate) {
      return next(errorHandler(409, "This tenant already rents this property"));
    }

    const tenancy = await Tenancy.create({
      tenantRef: tenant._id,
      ownerRef: listing.userRef,
      listingRef: listing._id,
      unitLabel: normalizeText(req.body.unitLabel) || undefined,
      rentAmount,
      currency:
        normalizeText(req.body.currency).toUpperCase().slice(0, 3) || "USD",
      dueDay: Math.min(Math.max(Number(req.body.dueDay) || 1, 1), 28),
      startDate: req.body.startDate ? new Date(req.body.startDate) : new Date(),
      endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
    });

    res.status(201).json(withRentDue(tenancy));
  } catch (err) {
    next(err);
  }
};

export const getMyTenancies = async (req, res, next) => {
  try {
    const tenancies = await Tenancy.find({
      tenantRef: req.user.id,
      status: "active",
    })
      .sort({ createdAt: -1 })
      .populate("listingRef", "name address location images")
      .populate("ownerRef", "username email phone");

    res.status(200).json({
      tenancies: tenancies.map((tenancy) => withRentDue(tenancy)),
    });
  } catch (err) {
    next(err);
  }
};

export const getOwnedTenancies = async (req, res, next) => {
  try {
    const tenancies = await Tenancy.find({ ownerRef: req.user.id })
      .sort({ status: 1, createdAt: -1 })
      .populate("listingRef", "name address location images")
      .populate("tenantRef", "username email phone");

    res.status(200).json({
      tenancies: tenancies.map((tenancy) => withRentDue(tenancy)),
    });
  } catch (err) {
    next(err);
  }
};

export const getTenancy = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("role");
    if (!user) return next(errorHandler(401, "Your session is invalid"));

    const tenancy = await loadTenancy(req.params.id, user);
    if (!tenancy) return next(errorHandler(404, "Tenancy not found"));
    res.status(200).json(withRentDue(tenancy));
  } catch (err) {
    next(err);
  }
};

export const updateTenancy = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Tenancy not found"));
    }

    const tenancy = await Tenancy.findById(req.params.id);
    if (!tenancy) return next(errorHandler(404, "Tenancy not found"));

    if (
      req.authUser.role !== "admin" &&
      toId(tenancy.ownerRef) !== toId(req.user.id)
    ) {
      return next(errorHandler(403, "Only the property owner can edit this"));
    }

    if (req.body.rentAmount !== undefined) {
      const rentAmount = Number(req.body.rentAmount);
      if (!Number.isFinite(rentAmount) || rentAmount <= 0) {
        return next(errorHandler(400, "Monthly rent must be greater than 0"));
      }
      tenancy.rentAmount = rentAmount;
    }

    if (req.body.currency !== undefined) {
      tenancy.currency =
        normalizeText(req.body.currency).toUpperCase().slice(0, 3) || "USD";
    }

    if (req.body.dueDay !== undefined) {
      tenancy.dueDay = Math.min(Math.max(Number(req.body.dueDay) || 1, 1), 28);
    }

    if (req.body.unitLabel !== undefined) {
      tenancy.unitLabel = normalizeText(req.body.unitLabel) || undefined;
    }

    if (req.body.endDate !== undefined) {
      tenancy.endDate = req.body.endDate ? new Date(req.body.endDate) : undefined;
    }

    if (req.body.status !== undefined) {
      const status = normalizeText(req.body.status).toLowerCase();
      if (!["active", "ended"].includes(status)) {
        return next(errorHandler(400, "Status must be active or ended"));
      }
      tenancy.status = status;
    }

    await tenancy.save();
    res.status(200).json(withRentDue(tenancy));
  } catch (err) {
    next(err);
  }
};

export const addTenancyDocument = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("role");
    if (!user) return next(errorHandler(401, "Your session is invalid"));

    const tenancy = await loadTenancy(req.params.id, user);
    if (!tenancy) return next(errorHandler(404, "Tenancy not found"));

    const name = normalizeText(req.body.name);
    const url = normalizeText(req.body.url);
    if (!name || !url) {
      return next(errorHandler(400, "Document name and link are required"));
    }

    if (!/^https?:\/\//i.test(url) && !url.startsWith("/")) {
      return next(errorHandler(400, "Document link must be a web address"));
    }

    tenancy.documents.push({ name, url });
    await tenancy.save();
    res.status(201).json(tenancy);
  } catch (err) {
    next(err);
  }
};

export const removeTenancyDocument = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Tenancy not found"));
    }

    const tenancy = await Tenancy.findById(req.params.id);
    if (!tenancy) return next(errorHandler(404, "Tenancy not found"));

    if (
      req.authUser.role !== "admin" &&
      toId(tenancy.ownerRef) !== toId(req.user.id)
    ) {
      return next(errorHandler(403, "Only the property owner can remove files"));
    }

    tenancy.documents = tenancy.documents.filter(
      (document) => toId(document._id) !== toId(req.params.documentId),
    );
    await tenancy.save();
    res.status(200).json(tenancy);
  } catch (err) {
    next(err);
  }
};
