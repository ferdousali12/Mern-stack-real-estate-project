import mongoose from "mongoose";

const countrySchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      minlength: 2,
      maxlength: 2,
    },
    name: {
      type: String,
      required: true,
      index: true,
    },
    currency: {
      type: String,
      default: "",
    },
    phoneCode: {
      type: String,
      default: "",
    },
    flag: {
      type: String,
      default: "",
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

const Country = mongoose.model("Country", countrySchema);

export default Country;
