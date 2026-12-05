import mongoose from "mongoose";

const exchangeRateSchema = new mongoose.Schema(
  {
    base: {
      type: String,
      required: true,
      uppercase: true,
      default: "USD",
      unique: true,
    },
    rates: {
      type: Map,
      of: Number,
      default: {},
    },
    provider: {
      type: String,
      default: "",
    },
    fetchedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

const ExchangeRate = mongoose.model("ExchangeRate", exchangeRateSchema);

export default ExchangeRate;
