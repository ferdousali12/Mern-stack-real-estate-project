import mongoose from "mongoose";
import { SERVICE_CATEGORIES } from "./providerProfile.model.js";

const requestQuoteSchema = new mongoose.Schema({
  providerRef: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: "USD" },
  message: { type: String, maxlength: 2000 },
  status: { type: String, enum: ["pending", "accepted", "declined"], default: "pending" },
}, { timestamps: true });

const quoteActivitySchema = new mongoose.Schema({
  kind: { type: String, enum: ["quote-updated", "quote-withdrawn"], required: true },
  createdAt: { type: Date, required: true },
});

const serviceRequestSchema = new mongoose.Schema(
  {
    requesterRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tenancyRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenancy",
      index: true,
    },
    listingRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
    },
    category: {
      type: String,
      enum: SERVICE_CATEGORIES,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000,
    },
    urgency: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["open", "quoted", "accepted", "done", "cancelled"],
      default: "open",
      index: true,
    },
    quoteActivity: { type: [quoteActivitySchema], default: undefined, select: false },
    quoteAcceptedAt: Date,
    completedAt: Date,
    assignedProviderRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    // Missing on older requests, whose quotes are still in the legacy collection.
    quotes: { type: [requestQuoteSchema], default: undefined, select: false },
    city: {
      type: String,
      trim: true,
    },
    neighborhood: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 400,
    },
    preferredDate: {
      type: Date,
    },
    photos: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true },
);

serviceRequestSchema.index({ status: 1, category: 1, createdAt: -1 });

const ServiceRequest = mongoose.model(
  "ServiceRequest",
  serviceRequestSchema,
);

export default ServiceRequest;
