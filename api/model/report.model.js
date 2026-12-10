import mongoose from "mongoose";

const reportActionSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["reviewing", "hide", "dismiss", "ban", "resolve", "note"],
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    adminRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    adminName: {
      type: String,
      trim: true,
    },
    at: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const reportSchema = new mongoose.Schema(
  {
    reporterRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    listingRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      required: true,
      index: true,
    },
    reason: {
      type: String,
      enum: ["spam", "wrong-info", "unavailable", "safety", "other"],
      default: "other",
    },
    details: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ["new", "reviewing", "resolved"],
      default: "new",
      index: true,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    actions: {
      type: [reportActionSchema],
      default: [],
    },
  },
  { timestamps: true },
);

reportSchema.index({ listingRef: 1, reporterRef: 1 });

const Report = mongoose.model("Report", reportSchema);

export default Report;
