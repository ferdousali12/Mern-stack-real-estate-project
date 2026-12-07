import { isValidObjectId } from "mongoose";
import Report from "../model/report.model.js";
import Listing from "../model/listing.model.js";
import { errorHandler } from "../error.js";

const REASONS = ["spam", "wrong-info", "unavailable", "safety", "other"];
const STATUSES = ["open", "resolved"];
const DUPLICATE_WINDOW_DAYS = 7;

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

    if (
      req.user?.id &&
      String(listing.userRef) === String(req.user.id)
    ) {
      return next(errorHandler(403, "You cannot report your own listing"));
    }

    const reason = normalizeText(req.body.reason) || "other";
    if (!REASONS.includes(reason)) {
      return next(errorHandler(400, "Invalid report reason"));
    }

    if (req.user?.id) {
      const since = new Date(
        Date.now() - DUPLICATE_WINDOW_DAYS * 24 * 60 * 60 * 1000,
      );
      const duplicate = await Report.findOne({
        listingRef: listing._id,
        reporterRef: req.user.id,
        createdAt: { $gte: since },
      }).select("_id");

      if (duplicate) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          message: "You already reported this listing recently.",
        });
      }
    }

    await Report.create({
      listingRef: listing._id,
      reporterRef: req.user?.id || undefined,
      reason,
      details: normalizeText(req.body.details),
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
      .populate("listingRef", "name listingStatus images userRef")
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

    const status = normalizeText(req.body.status).toLowerCase();
    if (!STATUSES.includes(status)) {
      return next(errorHandler(400, "Invalid report status"));
    }

    const report = await Report.findById(req.params.id);
    if (!report) return next(errorHandler(404, "Report not found"));

    report.status = status;
    report.resolutionNote = normalizeText(req.body.resolutionNote);
    await report.save();

    res.status(200).json(report);
  } catch (err) {
    next(err);
  }
};
