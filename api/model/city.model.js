import mongoose from "mongoose";

const citySchema = new mongoose.Schema(
  {
    countryCode: {
      type: String,
      required: true,
      uppercase: true,
      index: true,
    },
    regionCode: {
      type: String,
      required: true,
      index: true,
    },
    regionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Region",
      index: true,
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

citySchema.index({ countryCode: 1, regionCode: 1, name: 1 });

const City = mongoose.model("City", citySchema);

export default City;
