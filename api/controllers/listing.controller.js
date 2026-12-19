import { isValidObjectId } from "mongoose";
import Listing from "../model/listing.model.js";
import Company from "../model/company.model.js";
import User from "../model/user.model.js";
import { errorHandler } from "../error.js";
import { companyMemberIds, getCompanyForUser } from "../utils/access.js";
import {
  DEFAULT_CURRENCY,
  FURNISHING_OPTIONS,
  LISTING_STATUSES,
  PROPERTY_KINDS,
  RENT_PERIODS,
  SUPPORTED_CURRENCIES,
} from "../utils/listingConstants.js";
import { convertToUsd, getExchangeRates } from "../services/exchangeRates.js";
import { detectImageType, discardStoredImage, storeImage } from "../utils/mediaStorage.js";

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

  if (data.type === "rent") {
    for (const field of ["rentalDeposit", "rentalAgentFee"]) {
      const value = data[field];
      if (value == null || value === "") continue;
      if (!["number", "string"].includes(typeof value) || !String(value).trim() ||
        !Number.isFinite(Number(value)) || Number(value) < 0) {
        return field === "rentalDeposit" ? "Enter a nonnegative deposit" : "Enter a nonnegative agent fee";
      }
    }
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
    listingData.rentalDeposit = toNumberOrUndefined(data.rentalDeposit);
    listingData.rentalAgentFee = toNumberOrUndefined(data.rentalAgentFee);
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

const loadRequester = async (req) => {
  if (!req.user?.id) return null;

  const user = await User.findById(req.user.id).select(
    "username role status phone email",
  );

  if (!user || user.status === "disabled") return null;
  return user;
};

const isOwnerOrAdmin = (listing, requester) => {
  if (!requester) return false;
  return (
    requester.role === "admin" ||
    String(getOwnerId(listing)) === String(requester._id)
  );
};

const canViewListing = (listing, requester) =>
  listing.listingStatus === "active" || isOwnerOrAdmin(listing, requester);

const toSafePoster = (user) => {
  if (!user) return null;

  return {
    username: user.username,
    role: user.role,
    agencyName: user.agencyName || "",
    languages: Array.isArray(user.languages) ? user.languages : [],
    memberSince: user.createdAt,
    hasPhone: Boolean(user.phone),
  };
};

export const uploadListingImages = async (req, res, next) => {
  const stored = [];
  try {
    const files = Array.isArray(req.files) ? req.files : [];

    if (files.length === 0) {
      return next(errorHandler(400, "Choose at least one image to upload"));
    }

    if (files.some((file) => !detectImageType(file.buffer))) {
      return next(errorHandler(400, "Only JPG, PNG, and WEBP images are allowed"));
    }

    for (const file of files) {
      stored.push(await storeImage(file));
    }

    res.status(201).json({
      success: true,
      images: stored.map((item) => item.url),
      files: stored,
    });
  } catch (err) {
    await Promise.allSettled(stored.map(discardStoredImage));
    next(err);
  }
};

export const createListing = async (req, res, next) => {
  try {
    const role = req.authUser.role;
    const listingType = req.body.type;

    if (!["admin", "agent", "owner", "company"].includes(role)) {
      return next(
        errorHandler(
          403,
          "Only admins, agents, owners and company owners can create listings",
        ),
      );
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

    const listingData = buildListingData(req.body, req.user.id, priceUsd);

    // Marketplace policy: agent and owner submissions need review, admins go
    // live immediately. Never trust a client-supplied status here.
    listingData.listingStatus = role === "admin" ? "active" : "pending";
    listingData.featured = role === "admin" ? toBoolean(req.body.featured) : false;

    const listing = new Listing(listingData);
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

    const requester = await loadRequester(req);
    if (!canViewListing(listing, requester)) {
      return next(errorHandler(404, "Listing not found"));
    }

    res.status(200).json(listing);
  } catch (err) {
    next(err);
  }
};

/**
 * Public detail payload: the listing plus a privacy-safe poster summary.
 * Email, password, and the raw phone number never appear here.
 */
export const getPublicListing = async (req, res, next) => {
  try {
    const idError = validateListingId(req.params.id);
    if (idError) return next(idError);

    const listing = await Listing.findById(req.params.id).populate(
      "userRef",
      "username role agencyName languages createdAt phone",
    );

    if (!listing) {
      return next(errorHandler(404, "Listing not found"));
    }

    const requester = await loadRequester(req);
    if (!canViewListing(listing, requester)) {
      return next(errorHandler(404, "Listing not found"));
    }

    const posterUser =
      listing.userRef && typeof listing.userRef === "object"
        ? listing.userRef
        : null;
    const payload = listing.toObject({ virtuals: true });

    if (posterUser) {
      payload.userRef = posterUser._id;
    }

    const company = posterUser ? await getCompanyForUser(posterUser._id) : null;

    res.status(200).json({
      listing: payload,
      poster: toSafePoster(posterUser),
      company: company
        ? {
            _id: company._id,
            name: company.name,
            slug: company.slug,
            logo: company.logo,
            phone: company.phone,
            approvalStatus: company.approvalStatus,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
};

export const revealListingPhone = async (req, res, next) => {
  try {
    const idError = validateListingId(req.params.id);
    if (idError) return next(idError);

    const listing = await Listing.findById(req.params.id).populate(
      "userRef",
      "phone",
    );

    if (!listing) {
      return next(errorHandler(404, "Listing not found"));
    }

    const requester = await loadRequester(req);
    if (!canViewListing(listing, requester)) {
      return next(errorHandler(404, "Listing not found"));
    }

    const phone = listing.userRef?.phone;
    if (!phone) {
      return next(
        errorHandler(404, "This poster has not shared a phone number yet"),
      );
    }

    await Listing.updateOne({ _id: listing._id }, { $inc: { phoneReveals: 1 } });

    res.status(200).json({ phone, phoneReveals: listing.phoneReveals + 1 });
  } catch (err) {
    next(err);
  }
};

export const getListings = async (req, res, next) => {
  try {
    const requester = await loadRequester(req);
    const isAdmin = requester?.role === "admin";

    const requestedLimit = toNumberOrUndefined(req.query.limit) ?? 12;
    const limit = Math.min(Math.max(Math.trunc(requestedLimit), 1), 50);
    const requestedStart = toNumberOrUndefined(req.query.startIndex) ?? 0;
    const startIndex = Math.min(
      Math.max(Math.trunc(requestedStart), 0),
      Number.MAX_SAFE_INTEGER,
    );

    const offer = ["true", "false"].includes(req.query.offer)
      ? req.query.offer === "true"
      : undefined;
    const featured = ["true", "false"].includes(req.query.featured)
      ? req.query.featured === "true"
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
    const wantsAllStatuses =
      isAdmin && String(req.query.listingStatus || "").toLowerCase() === "all";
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
    const companyKey =
      typeof req.query.company === "string" ? req.query.company.trim() : "";

    const query = {};

    // "Company" filter: match every listing posted by an agency member.
    if (companyKey) {
      const company = isValidObjectId(companyKey)
        ? await Company.findById(companyKey)
        : await Company.findOne({ slug: companyKey.toLowerCase() });
      query.userRef = company
        ? { $in: companyMemberIds(company) }
        : { $in: [] };
    }

    if (offer !== undefined) query.offer = offer;
    if (featured !== undefined) query.featured = featured;
    if (furnished !== undefined) query.furnished = furnished;
    if (parking !== undefined) query.parking = parking;
    if (type) query.type = type;
    if (propertyKind) query.propertyKind = propertyKind;
    if (rentPeriod) query.rentPeriod = rentPeriod;
    if (beds !== undefined) query.beds = { $gte: beds };
    if (baths !== undefined) query.baths = { $gte: baths };
    if (/^[A-Z]{2}$/.test(country)) query["location.country"] = country;

    // Public feeds only ever expose active listings. Admins may request a
    // specific lifecycle status (or all of them) for moderation screens.
    if (!wantsAllStatuses) {
      query.listingStatus = isAdmin && listingStatus ? listingStatus : "active";
    }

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

      // Searching an agency name should also surface its team's listings.
      const matchingCompanies = await Company.find({
        approvalStatus: "approved",
        name: { $regex: pattern },
      }).select("ownerRef members");

      const agencyUserIds = matchingCompanies.flatMap((company) =>
        companyMemberIds(company),
      );

      if (agencyUserIds.length > 0) {
        query.$or.push({ userRef: { $in: agencyUserIds } });
      }
    }

    const sortOptions = {
      createdAt_desc: { createdAt: -1, _id: -1 },
      createdAt_asc: { createdAt: 1, _id: 1 },
      price_asc: { priceUsd: 1, regularPrice: 1, _id: 1 },
      price_desc: { priceUsd: -1, regularPrice: -1, _id: -1 },
    };

    const sort = Object.hasOwn(sortOptions, req.query.sort)
      ? sortOptions[req.query.sort]
      : sortOptions.createdAt_desc;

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

    // Posters cannot change the lifecycle state through a normal edit. Admins
    // keep that ability (the dedicated status endpoint is preferred).
    if (req.authUser.role !== "admin" || !Object.hasOwn(req.body, "listingStatus")) {
      delete updateData.listingStatus;
    } else {
      unsetData.sellerMayReactivate = "";
      if (updateData.listingStatus !== "archived") unsetData.rejectionReason = "";
    }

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

    for (const field of ["rentalDeposit", "rentalAgentFee"]) {
      if (updateData.type !== "rent" || (Object.hasOwn(req.body, field) && updateData[field] === undefined)) {
        delete updateData[field];
        unsetData[field] = "";
      }
    }
    if (updateData.type !== "rent" || (updateData.listingStatus && updateData.listingStatus !== "active")) {
      unsetData.availabilityConfirmedAt = "";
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

const POSTER_ACTION_TARGETS = ["active", "sold", "rented", "archived"];

/**
 * Poster lifecycle actions (mark sold/rented, archive, reactivate) plus admin
 * moderation (approve, reject, archive). Kept separate from the edit endpoint
 * so listing details and lifecycle state cannot be changed by accident.
 */
export const updateListingStatus = async (req, res, next) => {
  try {
    const idError = validateListingId(req.params.id);
    if (idError) return next(idError);

    const targetStatus = normalizeText(req.body.status).toLowerCase();

    if (!LISTING_STATUSES.includes(targetStatus)) {
      return next(errorHandler(400, "Invalid listing status"));
    }

    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      return next(errorHandler(404, "Listing not found"));
    }

    const role = req.authUser.role;
    const isAdmin = role === "admin";
    const isOwner = String(getOwnerId(listing)) === String(req.user.id);

    if (!isAdmin && !isOwner) {
      return next(errorHandler(403, "You can only manage your own listings"));
    }

    const rejectionReason = normalizeText(req.body.rejectionReason);
    const currentStatus = listing.listingStatus;
    const set = { listingStatus: targetStatus };
    const unset = targetStatus === "active" ? {} : { availabilityConfirmedAt: "" };

    if (isAdmin) {
      unset.sellerMayReactivate = "";
      if (targetStatus === "archived" && rejectionReason) set.rejectionReason = rejectionReason;
      else unset.rejectionReason = "";
    } else {
      if (role === "owner" && listing.type !== "rent") {
        return next(errorHandler(403, "Owners can only manage rent listings"));
      }

      if (!POSTER_ACTION_TARGETS.includes(targetStatus)) {
        return next(
          errorHandler(403, "You cannot move a listing to that status"),
        );
      }

      if (targetStatus === "sold" && listing.type !== "sale") {
        return next(errorHandler(400, "Only sale listings can be marked sold"));
      }

      if (targetStatus === "rented" && listing.type !== "rent") {
        return next(
          errorHandler(400, "Only rental listings can be marked rented"),
        );
      }

      if (targetStatus === currentStatus) return res.status(200).json(listing);

      if (targetStatus === "active" && listing.sellerMayReactivate !== true) {
        return next(errorHandler(403, "This listing requires admin approval to go live"));
      }
      if (["sold", "rented"].includes(targetStatus) && currentStatus !== "active") {
        return next(errorHandler(403, "Only a live listing can be marked sold or rented"));
      }
      if (targetStatus !== "active" && (currentStatus === "active" || listing.sellerMayReactivate === true)) {
        set.sellerMayReactivate = true;
      } else {
        unset.sellerMayReactivate = "";
      }
    }

    const updated = await Listing.findOneAndUpdate(
      { _id: listing._id, listingStatus: currentStatus, updatedAt: listing.updatedAt },
      { $set: set, $unset: unset },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated) return next(errorHandler(409, "The listing changed. Reload it before trying again"));

    res.status(200).json(updated);
  } catch (err) {
    next(err);
  }
};

export const confirmRentalAvailability = async (req, res, next) => {
  try {
    const idError = validateListingId(req.params.id);
    if (idError) return next(idError);
    const listing = await Listing.findById(req.params.id).select("userRef");
    if (!listing) return next(errorHandler(404, "Listing not found"));
    if (String(getOwnerId(listing)) !== String(req.user.id)) {
      return next(errorHandler(403, "Only the listing owner can confirm availability"));
    }

    const updated = await Listing.findOneAndUpdate(
      { _id: listing._id, userRef: req.user.id, type: "rent", listingStatus: "active" },
      { $set: { availabilityConfirmedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!updated) return next(errorHandler(409, "Only a live rental can be confirmed available"));
    res.json({ availabilityConfirmedAt: updated.availabilityConfirmedAt });
  } catch (err) {
    next(err);
  }
};

export const toggleListingFeatured = async (req, res, next) => {
  try {
    const idError = validateListingId(req.params.id);
    if (idError) return next(idError);

    const featured = toBoolean(req.body.featured);
    const listing = await Listing.findByIdAndUpdate(
      req.params.id,
      { $set: { featured } },
      { new: true },
    );

    if (!listing) {
      return next(errorHandler(404, "Listing not found"));
    }

    res.status(200).json(listing);
  } catch (err) {
    next(err);
  }
};
