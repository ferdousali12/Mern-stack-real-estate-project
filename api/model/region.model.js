import mongoose from "mongoose";

const regionSchema = new mongoose.Schema(
  {
    countryCode: {
      type: String,
      required: true,
      uppercase: true,
      index: true,
    },
    code: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      index: true,
    },
    latitude: {
      type: Number,
    },
    longitude: {
      type: Number,
    },
  },
  { timestamps: true },
);

regionSchema.index({ countryCode: 1, code: 1 }, { unique: true });

const Region = mongoose.model("Region", regionSchema);

export default Region;
