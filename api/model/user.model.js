import mongoose from "mongoose";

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
    },
    role: {
      type: String,
      enum: ["admin", "agent", "owner", "buyer"],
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
  },
  { timestamps: true },
);
const User = mongoose.model("User", userSchema);

export default User;
