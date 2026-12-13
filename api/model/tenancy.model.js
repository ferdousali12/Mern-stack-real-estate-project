import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true },
);

const tenancySchema = new mongoose.Schema(
  {
    tenantRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    ownerRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    listingRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      required: true,
      index: true,
    },
    unitLabel: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    rentAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: "USD",
    },
    dueDay: {
      type: Number,
      min: 1,
      max: 28,
      default: 1,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ["active", "ended"],
      default: "active",
      index: true,
    },
    // Older records remain readable without a key. New activations claim it atomically.
    activeKey: { type: String, unique: true, sparse: true, select: false },
    documents: {
      type: [documentSchema],
      default: [],
    },
  },
  { timestamps: true },
);

tenancySchema.index({ tenantRef: 1, status: 1 });

const Tenancy = mongoose.model("Tenancy", tenancySchema);

export default Tenancy;
