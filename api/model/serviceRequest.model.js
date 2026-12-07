import mongoose from "mongoose";
import { SERVICE_CATEGORIES } from "./providerProfile.model.js";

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
    assignedProviderRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    city: {
      type: String,
      trim: true,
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
