import { isValidObjectId } from "mongoose";
import Inquiry from "../model/inquiry.model.js";
import Listing from "../model/listing.model.js";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";
import { normalizePhone } from "../utils/phone.js";
import { sendInquiryNotification } from "../services/mailer.js";

const INQUIRY_STATUSES = ["new", "contacted", "closed"];
const DUPLICATE_WINDOW_DAYS = 7;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeText = (value) =>
  typeof value === "string" ? value.trim() : "";

const normalizeInquiryPhone = (value) => {
  const raw = normalizeText(value);
  if (!raw) return "";

  const parsed = normalizePhone(raw);
  if (parsed) return parsed;

  // Fall back to digits so the same number still matches for duplicates even
  // when the visitor does not include a country code.
  const digits = raw.replace(/[^\d]/g, "");
  return digits.length >= 7 ? digits : "";
};

const loadRequester = async (req) => {
  if (!req.user?.id) return null;
  const user = await User.findById(req.user.id).select("role status username email");
  if (!user || user.status === "disabled") return null;
  return user;
};

const canManage = (inquiry, requester) =>
  requester &&
  (requester.role === "admin" ||
    String(inquiry.posterRef) === String(requester._id));

export const createInquiry = async (req, res, next) => {
  try {
    // Honeypot: bots happily fill hidden fields. Pretend success, store nothing.
    if (normalizeText(req.body.website || req.body.honeypot)) {
      return res.status(200).json({
        success: true,
        message: "Thanks for your message.",
      });
    }

    const listingId = req.body.listingId || req.body.listingRef || req.params.id;
    if (!isValidObjectId(listingId)) {
      return next(errorHandler(400, "A valid listing is required"));
    }

    const name = normalizeText(req.body.name);
    const phone = normalizeInquiryPhone(req.body.phone);
    const email = normalizeText(req.body.email).toLowerCase();
    const message = normalizeText(req.body.message);

    if (!name || !phone || !message) {
      return next(
        errorHandler(400, "Name, a valid phone number, and message are required"),
      );
    }

    if (email && !EMAIL_PATTERN.test(email)) {
      return next(errorHandler(400, "Enter a valid email address"));
    }

    const listing = await Listing.findById(listingId).select(
      "name userRef listingStatus",
    );

    if (!listing) {
      return next(errorHandler(404, "Listing not found"));
    }

    if (listing.listingStatus !== "active") {
      return next(
        errorHandler(400, "This listing is no longer accepting inquiries"),
      );
    }

    const requester = await loadRequester(req);

    if (requester && String(listing.userRef) === String(requester._id)) {
      return next(errorHandler(403, "You cannot inquire about your own listing"));
    }

    const since = new Date(
      Date.now() - DUPLICATE_WINDOW_DAYS * 24 * 60 * 60 * 1000,
    );
    const duplicate = await Inquiry.findOne({
      listingRef: listing._id,
      phone,
      createdAt: { $gte: since },
    }).select("_id");

    if (duplicate) {
      return res.status(200).json({
        success: true,
        duplicate: true,
        message:
          "You already contacted this poster about this listing in the last 7 days. They will be in touch soon.",
      });
    }

    const inquiry = await Inquiry.create({
      listingRef: listing._id,
      posterRef: listing.userRef,
      name,
      phone,
      email: email || undefined,
      message,
      source: "website",
    });

    // Notify the poster when SMTP is configured, but never block on it.
    const poster = await User.findById(listing.userRef).select("email");
    if (poster?.email) {
      sendInquiryNotification({
        to: poster.email,
        inquiry,
        listing,
      }).catch(() => {});
    }

    res.status(201).json({
      success: true,
      message: "Your inquiry has been sent.",
      inquiry: {
        _id: inquiry._id,
        status: inquiry.status,
        createdAt: inquiry.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const getInquiries = async (req, res, next) => {
  try {
    const requester = await loadRequester(req);
    if (!requester) {
      return next(errorHandler(401, "You must be signed in"));
    }

    const query = {};

    if (requester.role !== "admin") {
      query.posterRef = requester._id;
    }

    const status = normalizeText(req.query.status).toLowerCase();
    if (INQUIRY_STATUSES.includes(status)) query.status = status;

    const listingId = normalizeText(req.query.listingId);
    if (isValidObjectId(listingId)) query.listingRef = listingId;

    const search = normalizeText(req.query.search);
    if (search) {
      const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [{ name: pattern }, { phone: pattern }, { email: pattern }];
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
    const startIndex = Math.max(Number(req.query.startIndex) || 0, 0);

    const [inquiries, total, unread] = await Promise.all([
      Inquiry.find(query)
        .populate("listingRef", "name images type currency regularPrice")
        .sort({ createdAt: -1 })
        .skip(startIndex)
        .limit(limit),
      Inquiry.countDocuments(query),
      Inquiry.countDocuments({
        ...(requester.role === "admin" ? {} : { posterRef: requester._id }),
        isRead: false,
      }),
    ]);

    res.status(200).json({ inquiries, total, unread });
  } catch (err) {
    next(err);
  }
};

export const getInquiry = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Inquiry not found"));
    }

    const requester = await loadRequester(req);
    if (!requester) {
      return next(errorHandler(401, "You must be signed in"));
    }

    const inquiry = await Inquiry.findById(req.params.id).populate(
      "listingRef",
      "name images type currency regularPrice location address listingStatus",
    );

    if (!inquiry) {
      return next(errorHandler(404, "Inquiry not found"));
    }

    if (!canManage(inquiry, requester)) {
      return next(errorHandler(403, "You cannot view this inquiry"));
    }

    if (!inquiry.isRead) {
      inquiry.isRead = true;
      await inquiry.save();
    }

    res.status(200).json(inquiry);
  } catch (err) {
    next(err);
  }
};

export const updateInquiryStatus = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Inquiry not found"));
    }

    const status = normalizeText(req.body.status).toLowerCase();
    if (!INQUIRY_STATUSES.includes(status)) {
      return next(errorHandler(400, "Invalid inquiry status"));
    }

    const requester = await loadRequester(req);
    if (!requester) {
      return next(errorHandler(401, "You must be signed in"));
    }

    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) {
      return next(errorHandler(404, "Inquiry not found"));
    }

    if (!canManage(inquiry, requester)) {
      return next(errorHandler(403, "You cannot update this inquiry"));
    }

    inquiry.status = status;
    inquiry.isRead = true;
    await inquiry.save();

    res.status(200).json(inquiry);
  } catch (err) {
    next(err);
  }
};

export const getUnreadCount = async (req, res, next) => {
  try {
    const requester = await loadRequester(req);
    if (!requester) {
      return next(errorHandler(401, "You must be signed in"));
    }

    // Buyers do not have an inbox.
    if (!["admin", "agent", "owner"].includes(requester.role)) {
      return res.status(200).json({ unread: 0 });
    }

    const unread = await Inquiry.countDocuments({
      ...(requester.role === "admin" ? {} : { posterRef: requester._id }),
      isRead: false,
    });

    res.status(200).json({ unread });
  } catch (err) {
    next(err);
  }
};
