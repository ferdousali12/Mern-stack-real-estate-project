import mongoose from "mongoose";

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
      enum: ["open", "resolved"],
      default: "open",
      index: true,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
  },
  { timestamps: true },
);

const Report = mongoose.model("Report", reportSchema);

export default Report;
