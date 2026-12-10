import mongoose from "mongoose";

const assignmentLogSchema = new mongoose.Schema(
  {
    fromRef: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    fromName: { type: String, trim: true },
    toRef: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    toName: { type: String, trim: true },
    byRef: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    byName: { type: String, trim: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const inquirySchema = new mongoose.Schema(
  {
    listingRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Listing",
      required: true,
      index: true,
    },
    posterRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 4000,
    },
    source: {
      type: String,
      enum: ["website"],
      default: "website",
    },
    status: {
      type: String,
      enum: ["new", "contacted", "closed"],
      default: "new",
      index: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    assignmentLog: {
      type: [assignmentLogSchema],
      default: [],
    },
    inquirerRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    companyRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      index: true,
    },
    // Other listings the same phone number asked about while this inquiry was
    // still open. The thread stays in one place for the company inbox.
    relatedListings: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "Listing",
      default: [],
    },
    lastContactAt: {
      type: Date,
    },
  },
  { timestamps: true },
);

inquirySchema.index({ listingRef: 1, phone: 1, createdAt: -1 });
inquirySchema.index({ posterRef: 1, createdAt: -1 });
inquirySchema.index({ companyRef: 1, phone: 1, status: 1 });

const Inquiry = mongoose.model("Inquiry", inquirySchema);

export default Inquiry;
