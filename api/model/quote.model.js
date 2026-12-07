import mongoose from "mongoose";

const quoteSchema = new mongoose.Schema(
  {
    serviceRequestRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceRequest",
      required: true,
      index: true,
    },
    providerRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    amount: {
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
    message: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined"],
      default: "pending",
      index: true,
    },
  },
  { timestamps: true },
);

quoteSchema.index(
  { serviceRequestRef: 1, providerRef: 1 },
  { unique: true },
);

const Quote = mongoose.model("Quote", quoteSchema);

export default Quote;
