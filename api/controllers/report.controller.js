import { isValidObjectId } from "mongoose";
import Report from "../model/report.model.js";
import Listing from "../model/listing.model.js";
import User from "../model/user.model.js";
import { revokeAccountSessions } from "../utils/sessions.js";
import { errorHandler } from "../error.js";

const REASONS = ["spam", "wrong-info", "unavailable", "safety", "other"];
const STATUSES = ["new", "reviewing", "resolved"];
const ACTIONS = ["reviewing", "hide", "dismiss", "ban", "resolve", "note"];

const normalizeText = (value) =>
  typeof value === "string" ? value.trim() : "";

export const createReport = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.body.listingId)) {
      return next(errorHandler(400, "A valid listing is required"));
    }

    const listing = await Listing.findById(req.body.listingId).select(
      "name userRef",
    );
    if (!listing) return next(errorHandler(404, "Listing not found"));

    if (req.user?.id && String(listing.userRef) === String(req.user.id)) {
      return next(errorHandler(403, "You cannot report your own listing"));
    }

    const reason = normalizeText(req.body.reason) || "other";
    if (!REASONS.includes(reason)) {
      return next(errorHandler(400, "Invalid report reason"));
    }

    // One report per signed-in user per listing, no matter how old it is.
    if (req.user?.id) {
      const duplicate = await Report.findOne({
        listingRef: listing._id,
        reporterRef: req.user.id,
      }).select("_id");

      if (duplicate) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          message: "You already reported this listing. Our team is on it.",
        });
      }
    }

    await Report.create({
      listingRef: listing._id,
      reporterRef: req.user?.id || undefined,
      reason,
      details: normalizeText(req.body.details),
      status: "new",
    });

    res.status(201).json({
      success: true,
      message: "Thanks. Our team will review this listing.",
    });
  } catch (err) {
    next(err);
  }
};

export const getReports = async (req, res, next) => {
  try {
    const status = normalizeText(req.query.status).toLowerCase();
    const query = STATUSES.includes(status) ? { status } : {};

    const reports = await Report.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate({
        path: "listingRef",
        select: "name listingStatus images userRef address type currency regularPrice",
        populate: { path: "userRef", select: "username email status role" },
      })
      .populate("reporterRef", "username email");

    res.status(200).json({ reports });
  } catch (err) {
    next(err);
  }
};

export const updateReport = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return next(errorHandler(404, "Report not found"));
    }

    const requestedStatus = normalizeText(req.body.status).toLowerCase();
    const action = normalizeText(req.body.action).toLowerCase();

    if (requestedStatus && !STATUSES.includes(requestedStatus)) {
      return next(errorHandler(400, "Invalid report status"));
    }

    if (action && !ACTIONS.includes(action)) {
      return next(errorHandler(400, "Invalid moderation action"));
    }

    if (!requestedStatus && !action) {
      return next(errorHandler(400, "Choose a status or moderation action"));
    }

    const report = await Report.findById(req.params.id).populate(
      "listingRef",
      "name userRef listingStatus",
    );
    if (!report) return next(errorHandler(404, "Report not found"));

    const note = normalizeText(req.body.resolutionNote || req.body.note);

    if (action === "hide" && report.listingRef?._id) {
      await Listing.updateOne(
        { _id: report.listingRef._id },
        { $set: { listingStatus: "archived" }, $unset: { sellerMayReactivate: "", availabilityConfirmedAt: "" } },
      );
      report.status = "resolved";
    } else if (action === "ban" && report.listingRef?.userRef) {
      await User.updateOne(
        { _id: report.listingRef.userRef, status: { $ne: "disabled" } },
        { $set: { status: "disabled" }, ...revokeAccountSessions() },
      );
      report.status = "resolved";
    } else if (action === "dismiss") {
      report.status = "resolved";
    } else if (action === "resolve") {
      report.status = "resolved";
    } else if (action === "reviewing") {
      report.status = "reviewing";
    } else if (requestedStatus) {
      report.status = requestedStatus;
    }

    if (action) {
      report.actions.push({
        action,
        note,
        adminRef: req.user.id,
        adminName: req.authUser?.username || "",
        at: new Date(),
      });
    }

    if (note) report.resolutionNote = note;

    await report.save();

    res.status(200).json(report);
  } catch (err) {
    next(err);
  }
};
