import { isValidObjectId } from "mongoose";
import Country from "../model/country.model.js";
import Region from "../model/region.model.js";
import City from "../model/city.model.js";
import { errorHandler } from "../error.js";

const normalizeCountry = (value) =>
  typeof value === "string" ? value.trim().toUpperCase() : "";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toLimit = (value, fallback = 500) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(Math.max(Math.floor(number), 1), 1000);
};

export const getCountries = async (req, res, next) => {
  try {
    const countries = await Country.find(
      {},
      {
        _id: 0,
        code: 1,
        name: 1,
        currency: 1,
        phoneCode: 1,
        flag: 1,
        latitude: 1,
        longitude: 1,
      },
    )
      .sort({ name: 1 })
      .lean();

    res.status(200).json(countries);
  } catch (err) {
    next(err);
  }
};

export const getRegions = async (req, res, next) => {
  try {
    const countryCode = normalizeCountry(req.query.country);

    if (!/^[A-Z]{2}$/.test(countryCode)) {
      return next(
        errorHandler(400, "country must be a 2-letter ISO country code"),
      );
    }

    const regions = await Region.find({ countryCode })
      .sort({ name: 1 })
      .lean();

    res.status(200).json(
      regions.map((region) => ({
        id: region._id,
        code: region.code,
        name: region.name,
        countryCode: region.countryCode,
        latitude: region.latitude,
        longitude: region.longitude,
      })),
    );
  } catch (err) {
    next(err);
  }
};

export const getCities = async (req, res, next) => {
  try {
    const regionId = req.query.region;

    if (!isValidObjectId(regionId)) {
      return next(errorHandler(400, "region must be a valid region id"));
    }

    const region = await Region.findById(regionId).lean();

    if (!region) {
      return next(errorHandler(404, "Region not found"));
    }

    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const limit = toLimit(req.query.limit);
    const filter = { regionId: region._id };

    if (query) {
      filter.name = { $regex: `^${escapeRegex(query)}`, $options: "i" };
    }

    const cities = await City.find(filter)
      .sort({ name: 1 })
      .limit(limit)
      .lean();

    res.status(200).json(
      cities.map((city) => ({
        id: city._id,
        name: city.name,
        countryCode: city.countryCode,
        regionCode: city.regionCode,
        latitude: city.latitude,
        longitude: city.longitude,
      })),
    );
  } catch (err) {
    next(err);
  }
};
