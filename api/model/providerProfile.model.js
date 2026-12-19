import mongoose from "mongoose";

export const SERVICE_CATEGORIES = [
  "plumbing",
  "electrical",
  "cctv_alarms",
  "painting",
  "cleaning",
  "carpentry",
  "hvac",
  "moving",
  "other",
];

const providerProfileSchema = new mongoose.Schema(
  {
    userRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    categories: {
      type: [{ type: String, enum: SERVICE_CATEGORIES }],
      default: [],
    },
    serviceAreas: {
      type: [String],
      default: [],
    },
    neighborhoods: {
      type: [String],
      default: [],
    },
    workOffered: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    acceptsUrgentCalls: Boolean,
    bio: {
      type: String,
      trim: true,
      maxlength: 4000,
    },
    phone: {
      type: String,
      trim: true,
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    ratingAvg: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

const ProviderProfile = mongoose.model(
  "ProviderProfile",
  providerProfileSchema,
);

export default ProviderProfile;
