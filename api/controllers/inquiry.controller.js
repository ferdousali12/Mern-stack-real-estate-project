import { isValidObjectId } from "mongoose";
import Inquiry from "../model/inquiry.model.js";
import Listing from "../model/listing.model.js";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";
import { normalizePhone } from "../utils/phone.js";
import { sendInquiryNotification } from "../services/mailer.js";
import {
  companyMemberIds,
  getCompanyForUser,
  isCompanyManager,
  toId,
} from "../utils/access.js";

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

const canManage = async (inquiry, requester) => {
  if (!requester) return false;
  if (requester.role === "admin") return true;
  if (toId(inquiry.posterRef) === toId(requester._id)) return true;
  if (inquiry.assignedTo && toId(inquiry.assignedTo) === toId(requester._id)) {
    return true;
  }

  if (requester.role === "company") {
    const company = await getCompanyForUser(requester._id);
    return (
      company &&
      companyMemberIds(company).includes(toId(inquiry.posterRef))
    );
  }

  return false;
};

const inboxScope = async (requester) => {
  if (requester.role === "admin") return {};

  if (requester.role === "company") {
    const company = await getCompanyForUser(requester._id);
    return company
      ? { posterRef: { $in: companyMemberIds(company) } }
      : { posterRef: requester._id };
  }

  if (requester.role === "agent") {
    return {
      $or: [{ posterRef: requester._id }, { assignedTo: requester._id }],
    };
  }

  return { posterRef: requester._id };
};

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
      inquirerRef: requester?._id,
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

    const query = await inboxScope(requester);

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
        .populate("assignedTo", "username role")
        .sort({ createdAt: -1 })
        .skip(startIndex)
        .limit(limit),
      Inquiry.countDocuments(query),
      Inquiry.countDocuments({ ...(await inboxScope(requester)), isRead: false }),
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

    const inquiry = await Inquiry.findById(req.params.id)
      .populate(
        "listingRef",
        "name images type currency regularPrice location address listingStatus",
      )
      .populate("assignedTo", "username role");

    if (!inquiry) {
      return next(errorHandler(404, "Inquiry not found"));
    }

    if (!(await canManage(inquiry, requester))) {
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

    if (!(await canManage(inquiry, requester))) {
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

    // Only inbox roles have listing inquiries. Providers use service requests.
    if (!["admin", "agent", "owner", "company"].includes(requester.role)) {
      return res.status(200).json({ unread: 0 });
    }

    const unread = await Inquiry.countDocuments({
      ...(await inboxScope(requester)),
      isRead: false,
    });

    res.status(200).json({ unread });
  } catch (err) {
    next(err);
  }
};

export const assignInquiry = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Inquiry not found"));
    }

    const requester = await loadRequester(req);
    if (!requester) {
      return next(errorHandler(401, "You must be signed in"));
    }

    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) return next(errorHandler(404, "Inquiry not found"));

    if (!(await canManage(inquiry, requester))) {
      return next(errorHandler(403, "You cannot assign this inquiry"));
    }

    const assignedTo = req.body.assignedTo;
    const company = await getCompanyForUser(requester._id);

    // Only managers and admins can hand a lead to someone else.
    if (
      company &&
      !isCompanyManager(company, requester._id) &&
      requester.role !== "admin" &&
      toId(assignedTo) !== toId(requester._id)
    ) {
      return next(errorHandler(403, "Only managers can assign leads"));
    }

    if (!assignedTo) {
      inquiry.assignedTo = undefined;
      await inquiry.save();
      return res.status(200).json(inquiry);
    }

    if (!isValidObjectId(assignedTo)) {
      return next(errorHandler(400, "Choose a valid team member"));
    }

    const assignee = await User.findById(assignedTo).select("role status");
    if (!assignee || assignee.status === "disabled") {
      return next(errorHandler(404, "That account cannot take leads"));
    }

    if (company) {
      if (!companyMemberIds(company).includes(toId(assignee._id))) {
        return next(
          errorHandler(403, "You can only assign leads to your own company"),
        );
      }
    } else if (
      requester.role !== "admin" &&
      toId(assignee._id) !== toId(requester._id)
    ) {
      return next(
        errorHandler(403, "Join a company to assign leads to other people"),
      );
    }

    inquiry.assignedTo = assignee._id;
    inquiry.isRead = true;
    await inquiry.save();

    res.status(200).json(
      await inquiry.populate("assignedTo", "username role"),
    );
  } catch (err) {
    next(err);
  }
};
