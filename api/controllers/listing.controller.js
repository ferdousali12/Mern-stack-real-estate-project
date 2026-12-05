import { isValidObjectId } from "mongoose";
import Listing from "../model/listing.model.js";
import { errorHandler } from "../error.js";
import {
  DEFAULT_CURRENCY,
  FURNISHING_OPTIONS,
  LISTING_STATUSES,
  PROPERTY_KINDS,
  RENT_PERIODS,
  SUPPORTED_CURRENCIES,
} from "../utils/listingConstants.js";
import { convertToUsd, getExchangeRates } from "../services/exchangeRates.js";

const toBoolean = (value) => value === true || value === "true";

const toNumberOrUndefined = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

const normalizeImages = (images) => {
  if (Array.isArray(images)) {
    return images.map((image) => String(image).trim()).filter(Boolean);
  }

  if (typeof images === "string") {
    return images
      .split(",")
      .map((image) => image.trim())
      .filter(Boolean);
  }

  return [];
};

const normalizeText = (value) =>
  typeof value === "string" ? value.trim() : "";

const normalizeEnum = (value, allowed) => {
  const normalized = normalizeText(value).toLowerCase();
  return allowed.includes(normalized) ? normalized : undefined;
};

const normalizeCurrency = (value) => {
  const normalized = normalizeText(value).toUpperCase();
  return SUPPORTED_CURRENCIES.includes(normalized) ? normalized : undefined;
};

const normalizeAmenities = (amenities) => {
  const source = Array.isArray(amenities)
    ? amenities
    : typeof amenities === "string"
      ? amenities.split(",")
      : [];

  return [...new Set(source.map((item) => normalizeText(item)).filter(Boolean))];
};

const normalizeLocation = (location) => {
  if (!location || typeof location !== "object") return undefined;

  const normalized = {};
  const country = normalizeText(location.country).toUpperCase();
  const region = normalizeText(location.region);
  const city = normalizeText(location.city);
  const area = normalizeText(location.area);
  const street = normalizeText(location.street);
  const postalCode = normalizeText(location.postalCode);
  const lat = toNumberOrUndefined(location.coordinates?.lat);
  const lng = toNumberOrUndefined(location.coordinates?.lng);

  if (country) normalized.country = country;
  if (region) normalized.region = region;
  if (city) normalized.city = city;
  if (area) normalized.area = area;
  if (street) normalized.street = street;
  if (postalCode) normalized.postalCode = postalCode;

  if (lat !== undefined && lng !== undefined) {
    normalized.coordinates = { lat, lng };
    normalized.geo = { type: "Point", coordinates: [lng, lat] };
  }

  return Object.keys(normalized).length > 0 ? normalized : undefined;
};

const validateLocation = (location) => {
  if (location === undefined || location === null) return null;

  if (typeof location !== "object") {
    return "location must be an object";
  }

  const country = normalizeText(location.country);

  if (country && !/^[A-Za-z]{2}$/.test(country)) {
    return "location.country must be a 2-letter ISO country code";
  }

  const rawLat = location.coordinates?.lat;
  const rawLng = location.coordinates?.lng;
  const hasLat = rawLat !== undefined && rawLat !== null && rawLat !== "";
  const hasLng = rawLng !== undefined && rawLng !== null && rawLng !== "";

  if (hasLat !== hasLng) {
    return "Both latitude and longitude are required for a location pin";
  }

  if (hasLat && hasLng) {
    const lat = Number(rawLat);
    const lng = Number(rawLng);

    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return "Latitude must be between -90 and 90";
    }

    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      return "Longitude must be between -180 and 180";
    }
  }

  return null;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const currentYear = () => new Date().getUTCFullYear() + 1;

const validateListing = (data) => {
  const requiredFields = ["name", "description", "address", "beds", "baths", "type"];

  for (const field of requiredFields) {
    if (data[field] === undefined || data[field] === null || data[field] === "") {
      return `${field} is required`;
    }
  }

  const regularPrice = Number(data.regularPrice);
  if (!Number.isFinite(regularPrice) || regularPrice <= 0) {
    return "regularPrice must be greater than 0";
  }

  const discountPrice = toNumberOrUndefined(data.discountPrice);
  if (discountPrice !== undefined) {
    if (discountPrice <= 0) {
      return "discountPrice must be greater than 0";
    }

    if (discountPrice >= regularPrice) {
      return "discountPrice must be less than regularPrice";
    }
  }

  const beds = Number(data.beds);
  if (!Number.isFinite(beds) || beds < 1) {
    return "beds must be at least 1";
  }

  const baths = Number(data.baths);
  if (!Number.isFinite(baths) || baths < 1) {
    return "baths must be at least 1";
  }

  if (!["rent", "sale"].includes(data.type)) {
    return "type must be rent or sale";
  }

  if (data.currency && !normalizeCurrency(data.currency)) {
    return "currency is not supported";
  }

  if (data.propertyKind && !PROPERTY_KINDS.includes(data.propertyKind)) {
    return "propertyKind is not supported";
  }

  if (data.listingStatus && !LISTING_STATUSES.includes(data.listingStatus)) {
    return "listingStatus is not supported";
  }

  if (data.furnishing && !FURNISHING_OPTIONS.includes(data.furnishing)) {
    return "furnishing is not supported";
  }

  if (data.type === "rent" && data.rentPeriod && !RENT_PERIODS.includes(data.rentPeriod)) {
    return "rentPeriod is not supported";
  }

  const areaSqm = toNumberOrUndefined(data.areaSqm);
  if (data.areaSqm !== undefined && data.areaSqm !== "" && (areaSqm === undefined || areaSqm <= 0)) {
    return "area must be greater than 0";
  }

  const floors = toNumberOrUndefined(data.floors);
  if (data.floors !== undefined && data.floors !== "" && (floors === undefined || floors < 0 || !Number.isInteger(floors))) {
    return "floors must be a whole number";
  }

  const yearBuilt = toNumberOrUndefined(data.yearBuilt);
  if (data.yearBuilt !== undefined && data.yearBuilt !== "") {
    if (yearBuilt === undefined || !Number.isInteger(yearBuilt) || yearBuilt < 1800 || yearBuilt > currentYear()) {
      return "yearBuilt is not valid";
    }
  }

  const locationError = validateLocation(data.location);

  if (locationError) {
    return locationError;
  }

  return null;
};

const computePriceUsd = async (amount, currency) => {
  const rates = await getExchangeRates();
  return convertToUsd(amount, currency || DEFAULT_CURRENCY, rates);
};

const buildListingData = (data, userRef, priceUsd) => {
  const listingData = {
    name: String(data.name).trim(),
    description: String(data.description).trim(),
    address: String(data.address).trim(),
    regularPrice: Number(data.regularPrice),
    discountPrice: toNumberOrUndefined(data.discountPrice),
    currency: normalizeCurrency(data.currency) || DEFAULT_CURRENCY,
    priceUsd,
    beds: Number(data.beds),
    baths: Number(data.baths),
    areaSqm: toNumberOrUndefined(data.areaSqm),
    floors: toNumberOrUndefined(data.floors),
    yearBuilt: toNumberOrUndefined(data.yearBuilt),
    propertyKind: normalizeEnum(data.propertyKind, PROPERTY_KINDS) || "house",
    furnishing: normalizeEnum(data.furnishing, FURNISHING_OPTIONS) || "unfurnished",
    amenities: normalizeAmenities(data.amenities),
    listingStatus: normalizeEnum(data.listingStatus, LISTING_STATUSES) || "active",
    furnished: toBoolean(data.furnished),
    parking: toBoolean(data.parking),
    type: data.type,
    offer: toBoolean(data.offer),
    images: normalizeImages(data.images),
  };

  // Keep legacy boolean in sync with the richer furnishing field.
  if (listingData.furnishing === "furnished") {
    listingData.furnished = true;
  }

  if (listingData.type === "rent") {
    listingData.rentPeriod = normalizeEnum(data.rentPeriod, RENT_PERIODS) || "month";
  }

  const location = normalizeLocation(data.location);

  if (location) {
    listingData.location = location;
  }

  if (userRef) {
    listingData.userRef = userRef;
  }

  return listingData;
};

const getOwnerId = (listing) =>
  typeof listing.userRef === "string" ? listing.userRef : listing.userRef?._id?.toString();

const validateListingId = (id) =>
  isValidObjectId(id) ? null : errorHandler(404, "Listing not found");

export const createListing = async (req, res, next) => {
  try {
    const role = req.authUser.role;
    const listingType = req.body.type;

    if (!["agent", "owner"].includes(role)) {
      return next(errorHandler(403, "Only agents and owners can create listings"));
    }

    if (role === "owner" && listingType === "sale") {
      return next(errorHandler(403, "Owners can create rent listings only"));
    }

    const validationMessage = validateListing(req.body);

    if (validationMessage) {
      return next(errorHandler(400, validationMessage));
    }

    const currency = normalizeCurrency(req.body.currency) || DEFAULT_CURRENCY;
    const priceUsd = await computePriceUsd(req.body.regularPrice, currency);

    const listing = new Listing(buildListingData(req.body, req.user.id, priceUsd));
    await listing.save();

    res.status(201).json(listing);
  } catch (err) {
    next(err);
  }
};

export const getListing = async (req, res, next) => {
  try {
    const idError = validateListingId(req.params.id);
    if (idError) return next(idError);

    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      return next(errorHandler(404, "Listing not found"));
    }

    res.status(200).json(listing);
  } catch (err) {
    next(err);
  }
};

export const getListings = async (req, res, next) => {
  try {
    const requestedLimit = toNumberOrUndefined(req.query.limit) ?? 12;
    const limit = Math.min(Math.max(requestedLimit, 1), 50);
    const startIndex = Math.max(toNumberOrUndefined(req.query.startIndex) ?? 0, 0);

    const offer = ["true", "false"].includes(req.query.offer)
      ? req.query.offer === "true"
      : undefined;
    const furnished = ["true", "false"].includes(req.query.furnished)
      ? req.query.furnished === "true"
      : undefined;
    const parking = ["true", "false"].includes(req.query.parking)
      ? req.query.parking === "true"
      : undefined;
    const type = ["rent", "sale"].includes(req.query.type) ? req.query.type : undefined;
    const propertyKind = normalizeEnum(req.query.propertyKind, PROPERTY_KINDS);
    const listingStatus = normalizeEnum(req.query.listingStatus, LISTING_STATUSES);
    const rentPeriod = normalizeEnum(req.query.rentPeriod, RENT_PERIODS);

    const country =
      typeof req.query.country === "string"
        ? req.query.country.trim().toUpperCase()
        : "";
    const region =
      typeof req.query.region === "string" ? req.query.region.trim() : "";
    const city =
      typeof req.query.city === "string" ? req.query.city.trim() : "";
    const area =
      typeof req.query.area === "string" ? req.query.area.trim() : "";
    const lat = toNumberOrUndefined(req.query.lat);
    const lng = toNumberOrUndefined(req.query.lng);
    const radiusKm = toNumberOrUndefined(req.query.radiusKm);

    const minPrice = toNumberOrUndefined(req.query.minPrice);
    const maxPrice = toNumberOrUndefined(req.query.maxPrice);
    const priceCurrency = normalizeCurrency(req.query.priceCurrency) || DEFAULT_CURRENCY;
    const beds = toNumberOrUndefined(req.query.beds);
    const baths = toNumberOrUndefined(req.query.baths);

    const searchTerm =
      typeof req.query.searchTerm === "string" ? req.query.searchTerm.trim() : "";

    const query = {};

    if (offer !== undefined) query.offer = offer;
    if (furnished !== undefined) query.furnished = furnished;
    if (parking !== undefined) query.parking = parking;
    if (type) query.type = type;
    if (propertyKind) query.propertyKind = propertyKind;
    if (rentPeriod) query.rentPeriod = rentPeriod;
    if (beds !== undefined) query.beds = { $gte: beds };
    if (baths !== undefined) query.baths = { $gte: baths };
    if (/^[A-Z]{2}$/.test(country)) query["location.country"] = country;

    // Public listing feed shows active listings by default.
    query.listingStatus = listingStatus || "active";

    if (region) {
      query["location.region"] = {
        $regex: new RegExp(`^${escapeRegex(region)}$`, "i"),
      };
    }

    if (city) {
      query["location.city"] = {
        $regex: new RegExp(`^${escapeRegex(city)}$`, "i"),
      };
    }

    if (area) {
      query["location.area"] = {
        $regex: new RegExp(`^${escapeRegex(area)}$`, "i"),
      };
    }

    if (
      lat !== undefined &&
      lng !== undefined &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      const radius =
        radiusKm !== undefined && radiusKm > 0
          ? Math.min(radiusKm, 20000)
          : 50;

      // Radius search in radians ($centerSphere) keeps normal sorting available.
      query["location.geo"] = {
        $geoWithin: {
          $centerSphere: [[lng, lat], radius / 6378.1],
        },
      };
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const rates = await getExchangeRates();
      const minUsd =
        minPrice !== undefined
          ? convertToUsd(minPrice, priceCurrency, rates)
          : undefined;
      const maxUsd =
        maxPrice !== undefined
          ? convertToUsd(maxPrice, priceCurrency, rates)
          : undefined;

      query.priceUsd = {};
      if (minUsd !== undefined) query.priceUsd.$gte = minUsd;
      if (maxUsd !== undefined) query.priceUsd.$lte = maxUsd;
      if (Object.keys(query.priceUsd).length === 0) delete query.priceUsd;
    }

    if (searchTerm) {
      const pattern = new RegExp(escapeRegex(searchTerm), "i");
      query.$or = [
        { name: { $regex: pattern } },
        { description: { $regex: pattern } },
        { address: { $regex: pattern } },
        { "location.city": { $regex: pattern } },
        { "location.region": { $regex: pattern } },
        { "location.area": { $regex: pattern } },
        { "location.country": { $regex: pattern } },
        { propertyKind: { $regex: pattern } },
      ];
    }

    const sortOptions = {
      createdAt_desc: { createdAt: -1 },
      createdAt_asc: { createdAt: 1 },
      price_asc: { priceUsd: 1, regularPrice: 1 },
      price_desc: { priceUsd: -1, regularPrice: -1 },
    };

    const sort =
      sortOptions[req.query.sort] || sortOptions.createdAt_desc;

    const listings = await Listing.find(query)
      .sort(sort)
      .limit(limit)
      .skip(startIndex);

    const total = await Listing.countDocuments(query);

    res.status(200).json({ listings, total });
  } catch (err) {
    next(err);
  }
};

export const getMyListings = async (req, res, next) => {
  try {
    const listings = await Listing.find({ userRef: req.user.id }).sort({
      createdAt: -1,
    });

    res.status(200).json({ listings, total: listings.length });
  } catch (err) {
    next(err);
  }
};

export const updateListing = async (req, res, next) => {
  try {
    const idError = validateListingId(req.params.id);
    if (idError) return next(idError);

    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      return next(errorHandler(404, "Listing not found"));
    }

    if (req.authUser.role !== "admin" && req.user.id !== getOwnerId(listing)) {
      return next(errorHandler(403, "You can only edit your own listings"));
    }

    const mergedData = { ...listing.toObject(), ...req.body };
    const validationMessage = validateListing(mergedData);

    if (validationMessage) {
      return next(errorHandler(400, validationMessage));
    }

    const currency = normalizeCurrency(mergedData.currency) || DEFAULT_CURRENCY;
    const priceUsd = await computePriceUsd(mergedData.regularPrice, currency);
    const updateData = buildListingData(mergedData, undefined, priceUsd);
    const unsetData = {};

    if (
      Object.prototype.hasOwnProperty.call(req.body, "discountPrice") &&
      updateData.discountPrice === undefined
    ) {
      delete updateData.discountPrice;
      unsetData.discountPrice = "";
    }

    if (
      Object.prototype.hasOwnProperty.call(req.body, "location") &&
      !updateData.location
    ) {
      unsetData.location = "";
    }

    for (const field of ["areaSqm", "floors", "yearBuilt"]) {
      if (
        Object.prototype.hasOwnProperty.call(req.body, field) &&
        updateData[field] === undefined
      ) {
        delete updateData[field];
        unsetData[field] = "";
      }
    }

    if (updateData.type !== "rent") {
      delete updateData.rentPeriod;
      unsetData.rentPeriod = "";
    }

    const updatedListing = await Listing.findByIdAndUpdate(
      req.params.id,
      {
        $set: updateData,
        ...(Object.keys(unsetData).length > 0 ? { $unset: unsetData } : {}),
      },
      { new: true },
    );

    res.status(200).json(updatedListing);
  } catch (err) {
    next(err);
  }
};

export const deleteListing = async (req, res, next) => {
  try {
    const idError = validateListingId(req.params.id);
    if (idError) return next(idError);

    const listing = await Listing.findById(req.params.id);

    if (!listing) {
      return next(errorHandler(404, "Listing not found"));
    }

    if (req.authUser.role === "owner" && listing.type !== "rent") {
      return next(errorHandler(403, "Owners can only manage rent listings"));
    }

    if (req.authUser.role !== "admin" && req.user.id !== getOwnerId(listing)) {
      return next(errorHandler(403, "You can only delete your own listings"));
    }

    await Listing.findByIdAndDelete(req.params.id);

    res.status(200).json("Listing deleted");
  } catch (err) {
    next(err);
  }
};
