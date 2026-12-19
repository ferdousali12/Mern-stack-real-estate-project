import mongoose from "mongoose";

const coordinatesSchema = new mongoose.Schema(
  {
    lat: Number,
    lng: Number,
  },
  { _id: false },
);

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["Point"],
      default: "Point",
    },
    coordinates: {
      type: [Number],
      default: undefined,
    },
  },
  { _id: false },
);

const locationSchema = new mongoose.Schema(
  {
    country: {
      type: String,
      trim: true,
      uppercase: true,
    },
    region: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
    },
    area: {
      type: String,
      trim: true,
    },
    street: {
      type: String,
      trim: true,
    },
    postalCode: {
      type: String,
      trim: true,
    },
    coordinates: {
      type: coordinatesSchema,
      default: undefined,
    },
    // GeoJSON copy used only for the 2dsphere index.
    geo: {
      type: geoPointSchema,
      default: undefined,
    },
  },
  { _id: false },
);

const listingSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      required: true,
    },
    location: {
      type: locationSchema,
      default: undefined,
    },
    regularPrice: {
      type: Number,
      required: true,
    },
    discountPrice: {
      type: Number,
    },
    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: "USD",
    },
    priceUsd: {
      type: Number,
    },
    beds: {
      type: Number,
      required: true,
    },
    baths: {
      type: Number,
      required: true,
    },
    areaSqm: {
      type: Number,
    },
    floors: {
      type: Number,
    },
    yearBuilt: {
      type: Number,
    },
    propertyKind: {
      type: String,
      enum: [
        "house",
        "apartment",
        "villa",
        "townhouse",
        "plot",
        "commercial",
        "office",
        "shop",
        "warehouse",
      ],
      default: "house",
    },
    furnishing: {
      type: String,
      enum: ["unfurnished", "semi", "furnished"],
      default: "unfurnished",
    },
    amenities: {
      type: [String],
      default: [],
    },
    listingStatus: {
      type: String,
      enum: ["draft", "pending", "active", "sold", "rented", "archived"],
      default: "active",
    },
    // Set when a seller takes an approved listing off the market.
    sellerMayReactivate: Boolean,
    availabilityConfirmedAt: Date,
    rentalDeposit: { type: Number, min: 0 },
    rentalAgentFee: { type: Number, min: 0 },
    rentPeriod: {
      type: String,
      enum: ["month", "week", "year", "night"],
    },
    furnished: {
      type: Boolean,
      default: false,
    },
    parking: {
      type: Boolean,
      default: false,
    },
    type: {
      type: String,
      enum: ["rent", "sale"],
      required: true,
    },
    offer: {
      type: Boolean,
      default: false,
    },
    featured: {
      type: Boolean,
      default: false,
    },
    phoneReveals: {
      type: Number,
      default: 0,
    },
    favoriteCount: {
      type: Number,
      default: 0,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    images: {
      type: [String],
      default: [],
    },
    userRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } },
);

// The lifecycle field historically shipped as `listingStatus`. Keep a read-only
// `status` alias so newer clients can use either name without duplicating data.
listingSchema.virtual("status").get(function status() {
  return this.listingStatus;
});

listingSchema.index({ "location.geo": "2dsphere" });
listingSchema.index({ "location.country": 1, "location.city": 1 });
listingSchema.index({ priceUsd: 1 });
listingSchema.index({ listingStatus: 1, createdAt: -1 });

const Listing = mongoose.model("Listing", listingSchema);

export default Listing;
