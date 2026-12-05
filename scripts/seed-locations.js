// Seed the global Country / Region / City reference collections.
//
// Usage:
//   npm run seed:locations
//
// Uses the free `country-state-city` dataset (bundled, no network required).
// Re-running replaces only reference data; users and listings are untouched.
import "dotenv/config";
import mongoose from "mongoose";
import {
  City as CityData,
  Country as CountryData,
  State as StateData,
} from "country-state-city";
import Country from "../api/model/country.model.js";
import Region from "../api/model/region.model.js";
import City from "../api/model/city.model.js";

const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/estate";
const CITY_BATCH_SIZE = 2000;

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

const emptyDatabase = async () => {
  await Promise.all([
    City.deleteMany({}),
    Region.deleteMany({}),
    Country.deleteMany({}),
  ]);
};

const seedCountry = async (country, totals) => {
  await Country.create({
    code: country.isoCode,
    name: country.name,
    currency: country.currency,
    phoneCode: country.phonecode,
    flag: country.flag,
    latitude: toNumber(country.latitude),
    longitude: toNumber(country.longitude),
  });
  totals.countries += 1;

  const states = StateData.getStatesOfCountry(country.isoCode);
  const cities = CityData.getCitiesOfCountry(country.isoCode) || [];
  const regionMeta = new Map();

  for (const state of states) {
    const code = state.isoCode || state.name;

    if (code) {
      regionMeta.set(code, {
        name: state.name,
        latitude: toNumber(state.latitude),
        longitude: toNumber(state.longitude),
      });
    }
  }

  for (const city of cities) {
    const code = city.stateCode || country.isoCode;

    if (!regionMeta.has(code)) {
      regionMeta.set(code, {
        name: code === country.isoCode ? country.name : code,
        latitude: toNumber(city.latitude),
        longitude: toNumber(city.longitude),
      });
    }
  }

  if (regionMeta.size === 0) return;

  const regionDocs = [...regionMeta.entries()].map(([code, meta]) => ({
    countryCode: country.isoCode,
    code,
    name: meta.name,
    latitude: meta.latitude,
    longitude: meta.longitude,
  }));

  const insertedRegions = await Region.insertMany(regionDocs, {
    ordered: false,
  });
  totals.regions += insertedRegions.length;

  const regionIdByCode = new Map(
    insertedRegions.map((region) => [region.code, region._id]),
  );

  const cityDocs = cities
    .map((city) => {
      const regionCode = city.stateCode || country.isoCode;
      const regionId = regionIdByCode.get(regionCode);

      if (!regionId) return null;

      return {
        countryCode: country.isoCode,
        regionCode,
        regionId,
        name: city.name,
        latitude: toNumber(city.latitude),
        longitude: toNumber(city.longitude),
      };
    })
    .filter(Boolean);

  for (let i = 0; i < cityDocs.length; i += CITY_BATCH_SIZE) {
    const batch = cityDocs.slice(i, i + CITY_BATCH_SIZE);
    await City.insertMany(batch, { ordered: false });
    totals.cities += batch.length;
  }
};

const run = async () => {
  await mongoose.connect(MONGO_URI);
  console.log("Connected. Clearing existing location reference data...");
  await emptyDatabase();

  const countries = CountryData.getAllCountries();
  const totals = { countries: 0, regions: 0, cities: 0 };

  for (let index = 0; index < countries.length; index += 1) {
    await seedCountry(countries[index], totals);

    if (index % 25 === 0 || index === countries.length - 1) {
      console.log(
        `Seeded ${index + 1}/${countries.length} countries ` +
          `(${totals.regions} regions, ${totals.cities} cities so far)`,
      );
    }
  }

  console.log(
    `Done: ${totals.countries} countries, ${totals.regions} regions, ${totals.cities} cities.`,
  );
};

try {
  await run();
} catch (err) {
  console.error("Location seed failed:", err);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
