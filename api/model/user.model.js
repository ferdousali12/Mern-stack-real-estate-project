import mongoose from "mongoose";

const savedSearchSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    query: {
      type: String,
      required: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true },
);

const userSchema = new mongoose.Schema(
  {
    //user input required
    username: {
      type: String,
      required: true,
      unique: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    passwordResetHash: {
      type: String,
      select: false,
      index: { unique: true, sparse: true },
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
    serviceNotificationsReadAt: { type: Date, select: false },
    sessionVersion: {
      type: Number,
      default: 0,
      select: false,
    },
    role: {
      type: String,
      enum: ["admin", "agent", "owner", "buyer", "company", "provider"],
      default: "buyer",
    },
    status: {
      type: String,
      enum: ["active", "disabled"],
      default: "active",
    },
    preferredCurrency: {
      type: String,
      uppercase: true,
      trim: true,
      default: "USD",
    },
    // Optional public contact details shown on listings.
    phone: {
      type: String,
      trim: true,
    },
    agencyName: {
      type: String,
      trim: true,
    },
    languages: {
      type: [String],
      default: [],
    },
    favorites: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "Listing",
      default: [],
    },
    savedSearches: {
      type: [savedSearchSchema],
      default: [],
    },
  },
  { timestamps: true },
);
const User = mongoose.model("User", userSchema);

export default User;
