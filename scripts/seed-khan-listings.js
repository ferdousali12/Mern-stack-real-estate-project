// Seed realistic listings under an existing account.
//
// Usage:
//   npm run seed:listings                # uses the "khan" account
//   npm run seed:listings -- <username>
//
// Re-running is safe: entries are upserted by (owner + listing name), so you
// will not create duplicates. If the account is a buyer it is promoted to
// "agent" so the listings can be managed from the UI.
import "dotenv/config";
import mongoose from "mongoose";
import Listing from "../api/model/listing.model.js";
import { reserveListingPhotoAccess } from "../api/utils/listingPhotoMaintenance.js";
import User from "../api/model/user.model.js";
import {
  convertToUsd,
  getExchangeRates,
} from "../api/services/exchangeRates.js";

const username = process.argv[2] || "khan";
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/estate";

// Approximate units per USD, only used when a rate is missing from the cache.
const FALLBACK_RATES = {
  USD: 1,
  GBP: 0.79,
  EUR: 0.92,
  AED: 3.6725,
  PKR: 278,
  INR: 83,
  BDT: 110,
  NPR: 133,
  LKR: 300,
  SAR: 3.75,
  QAR: 3.64,
  CAD: 1.36,
  AUD: 1.52,
};

const photo = (id) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;

const listings = [
  {
    name: "Modern 3-Bed Apartment in University Town",
    description:
      "A bright, fully furnished apartment in the heart of University Town, just minutes from restaurants, banks, and Peshawar University. The open-plan living area opens onto a private balcony, and the building has secure entry, backup power, and dedicated parking.",
    address: "Street 3, University Town, Peshawar, Khyber Pakhtunkhwa",
    location: {
      country: "PK",
      region: "Khyber Pakhtunkhwa",
      city: "Peshawar",
      area: "University Town",
      street: "Street 3",
      postalCode: "25000",
      coordinates: { lat: 34.0055, lng: 71.475 },
    },
    regularPrice: 95000,
    discountPrice: 85000,
    currency: "PKR",
    beds: 3,
    baths: 3,
    areaSqm: 180,
    floors: 1,
    yearBuilt: 2021,
    propertyKind: "apartment",
    furnishing: "furnished",
    amenities: ["Elevator", "Backup power", "Security", "Balcony", "Parking"],
    listingStatus: "active",
    rentPeriod: "month",
    parking: true,
    type: "rent",
    offer: true,
    images: [
      photo("photo-1522708323590-d24dbb6b0267"),
      photo("photo-1502672260266-1c1ef2d93688"),
    ],
  },
  {
    name: "5 Marla Family House in Hayatabad Phase 4",
    description:
      "A well-maintained 5 marla family home with a separate drawing room, tiled floors, and a private courtyard. Hayatabad Phase 4 is close to schools, hospitals, and the Ring Road, making it a practical choice for a growing family.",
    address: "Street 12, Hayatabad Phase 4, Peshawar, Khyber Pakhtunkhwa",
    location: {
      country: "PK",
      region: "Khyber Pakhtunkhwa",
      city: "Peshawar",
      area: "Hayatabad Phase 4",
      street: "Street 12",
      postalCode: "25100",
      coordinates: { lat: 33.9952, lng: 71.4392 },
    },
    regularPrice: 120000,
    currency: "PKR",
    beds: 4,
    baths: 4,
    areaSqm: 113,
    floors: 2,
    yearBuilt: 2018,
    propertyKind: "house",
    furnishing: "semi",
    amenities: ["Courtyard", "Servant quarter", "Parking", "Water tank"],
    listingStatus: "active",
    rentPeriod: "month",
    parking: true,
    type: "rent",
    offer: false,
    images: [
      photo("photo-1568605114967-8130f3a36994"),
      photo("photo-1570129477492-45c003edd2be"),
    ],
  },
  {
    name: "Luxury 1 Kanal Villa in DHA Phase 5 Lahore",
    description:
      "A designer 1 kanal villa with double-height ceilings, a landscaped lawn, and a modern kitchen. DHA Phase 5 offers wide roads, parks, and quick access to Ring Road and central Lahore. Ideal for a family looking for space and privacy.",
    address: "Block B, DHA Phase 5, Lahore, Punjab",
    location: {
      country: "PK",
      region: "Punjab",
      city: "Lahore",
      area: "DHA Phase 5",
      street: "Block B",
      postalCode: "54000",
      coordinates: { lat: 31.4697, lng: 74.4107 },
    },
    regularPrice: 65000000,
    currency: "PKR",
    beds: 6,
    baths: 7,
    areaSqm: 500,
    floors: 2,
    yearBuilt: 2020,
    propertyKind: "villa",
    furnishing: "semi",
    amenities: ["Lawn", "Swimming pool", "Home theatre", "Guard room", "Parking"],
    listingStatus: "active",
    parking: true,
    type: "sale",
    offer: false,
    images: [
      photo("photo-1600585154340-be6161a56a0c"),
      photo("photo-1613490493576-7fde63acd811"),
    ],
  },
  {
    name: "Sea-View 3-Bed Apartment in Clifton Block 2",
    description:
      "A high-floor apartment with unobstructed sea views from the living room and master bedroom. The building has a gym, community pool, 24/7 security, and two reserved parking spaces. Walking distance to Dolmen Mall and the beach.",
    address: "Khayaban-e-Saadi, Clifton Block 2, Karachi, Sindh",
    location: {
      country: "PK",
      region: "Sindh",
      city: "Karachi",
      area: "Clifton Block 2",
      street: "Khayaban-e-Saadi",
      postalCode: "75600",
      coordinates: { lat: 24.8138, lng: 67.0299 },
    },
    regularPrice: 42500000,
    currency: "PKR",
    beds: 3,
    baths: 4,
    areaSqm: 220,
    floors: 1,
    yearBuilt: 2017,
    propertyKind: "apartment",
    furnishing: "semi",
    amenities: ["Sea view", "Gym", "Pool", "Security", "Parking"],
    listingStatus: "active",
    parking: true,
    type: "sale",
    offer: false,
    images: [
      photo("photo-1560448204-e02f11c3d0e2"),
      photo("photo-1512453979798-5ea266f8880c"),
    ],
  },
  {
    name: "Furnished Studio Apartment in Bahria Town",
    description:
      "A compact, fully furnished studio ideal for students or a single professional. Includes a kitchenette, air conditioning, high-speed internet readiness, and access to community parks and a nearby market.",
    address: "Sector C, Bahria Town, Rawalpindi, Punjab",
    location: {
      country: "PK",
      region: "Punjab",
      city: "Rawalpindi",
      area: "Bahria Town Sector C",
      street: "Sector C",
      postalCode: "46000",
      coordinates: { lat: 33.5246, lng: 73.0967 },
    },
    regularPrice: 35000,
    currency: "PKR",
    beds: 1,
    baths: 1,
    areaSqm: 45,
    floors: 1,
    yearBuilt: 2022,
    propertyKind: "apartment",
    furnishing: "furnished",
    amenities: ["Air conditioning", "Kitchenette", "Security", "Wi-Fi ready"],
    listingStatus: "active",
    rentPeriod: "month",
    parking: false,
    type: "rent",
    offer: false,
    images: [
      photo("photo-1554995207-c18c203602cb"),
      photo("photo-1522708323590-d24dbb6b0267"),
    ],
  },
  {
    name: "Executive Office Floor in Blue Area Islamabad",
    description:
      "A ready-to-use office floor with a reception area, four cabins, a meeting room, and an open workspace. Located in Blue Area with easy access to Jinnah Avenue, Metro Bus, and major banks. Ideal for a growing company.",
    address: "Jinnah Avenue, Blue Area, Islamabad",
    location: {
      country: "PK",
      region: "Islamabad Capital Territory",
      city: "Islamabad",
      area: "Blue Area",
      street: "Jinnah Avenue",
      postalCode: "44000",
      coordinates: { lat: 33.715, lng: 73.07 },
    },
    regularPrice: 250000,
    currency: "PKR",
    beds: 1,
    baths: 2,
    areaSqm: 120,
    floors: 1,
    yearBuilt: 2016,
    propertyKind: "office",
    furnishing: "unfurnished",
    amenities: ["Reception", "Meeting room", "Elevator", "Backup power", "Parking"],
    listingStatus: "active",
    rentPeriod: "month",
    parking: true,
    type: "rent",
    offer: false,
    images: [
      photo("photo-1497366216548-37526070297c"),
      photo("photo-1497366811353-6870744d04b2"),
    ],
  },
  {
    name: "Brand-New 10 Marla House in DHA Islamabad",
    description:
      "A newly completed 10 marla house with modern finishes, imported fittings, and a private lawn. DHA Phase 2 is a secure, well-developed neighbourhood with schools, mosques, and commercial areas nearby.",
    address: "Sector D, DHA Phase 2, Islamabad",
    location: {
      country: "PK",
      region: "Islamabad Capital Territory",
      city: "Islamabad",
      area: "DHA Phase 2",
      street: "Sector D",
      postalCode: "44000",
      coordinates: { lat: 33.531, lng: 73.158 },
    },
    regularPrice: 95000000,
    currency: "PKR",
    beds: 5,
    baths: 6,
    areaSqm: 226,
    floors: 2,
    yearBuilt: 2024,
    propertyKind: "house",
    furnishing: "unfurnished",
    amenities: ["Lawn", "Modern kitchen", "Guard room", "Parking", "Solar ready"],
    listingStatus: "active",
    parking: true,
    type: "sale",
    offer: true,
    discountPrice: 91000000,
    images: [
      photo("photo-1600596542815-ffad4c1539a9"),
      photo("photo-1600607687939-ce8a6c25118c"),
    ],
  },
  {
    name: "Stylish 1-Bed Apartment in Dubai Marina",
    description:
      "A furnished 1-bedroom apartment with marina views, a modern kitchen, and access to a rooftop pool and gym. Steps from the promenade, restaurants, and the metro. A strong option for professionals or short stays.",
    address: "Marina Promenade, Dubai Marina, Dubai",
    location: {
      country: "AE",
      region: "Dubai",
      city: "Dubai",
      area: "Dubai Marina",
      street: "Marina Promenade",
      postalCode: "00000",
      coordinates: { lat: 25.0805, lng: 55.1403 },
    },
    regularPrice: 8500,
    currency: "AED",
    beds: 1,
    baths: 2,
    areaSqm: 75,
    floors: 1,
    yearBuilt: 2019,
    propertyKind: "apartment",
    furnishing: "furnished",
    amenities: ["Marina view", "Pool", "Gym", "Concierge", "Parking"],
    listingStatus: "active",
    rentPeriod: "month",
    parking: true,
    type: "rent",
    offer: false,
    images: [
      photo("photo-1512453979798-5ea266f8880c"),
      photo("photo-1502672260266-1c1ef2d93688"),
    ],
  },
  {
    name: "Commercial Plot on Ring Road Peshawar",
    description:
      "A prime commercial plot with direct Ring Road frontage, suitable for a showroom, warehouse, or mixed-use development. Clear title, levelled ground, and easy access for heavy vehicles.",
    address: "Ring Road, Peshawar, Khyber Pakhtunkhwa",
    location: {
      country: "PK",
      region: "Khyber Pakhtunkhwa",
      city: "Peshawar",
      area: "Ring Road",
      street: "Ring Road",
      postalCode: "25000",
      coordinates: { lat: 33.99, lng: 71.46 },
    },
    regularPrice: 30000000,
    currency: "PKR",
    beds: 1,
    baths: 1,
    areaSqm: 400,
    propertyKind: "plot",
    furnishing: "unfurnished",
    amenities: ["Corner plot", "Ring Road access", "Clear title"],
    listingStatus: "active",
    parking: true,
    type: "sale",
    offer: false,
    images: [photo("photo-1500382017468-9049fed747ef")],
  },
];

const toUsd = (amount, currency, rates) => {
  const converted = convertToUsd(amount, currency, rates);
  if (converted !== undefined) return converted;

  const fallback = FALLBACK_RATES[currency] || 1;
  return Math.round((Number(amount) / fallback) * 100) / 100;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const main = async () => {
  await mongoose.connect(MONGO_URI);
  releasePhotoWriter = await reserveListingPhotoAccess(mongoose.connection.db, "writer");
  console.log(`Connected to ${MONGO_URI}`);

  const user = await User.findOne({
    username: new RegExp(`^${escapeRegex(username)}$`, "i"),
  });

  if (!user) {
    const allUsers = await User.find({}, "username").lean();
    throw new Error(
      `No account named "${username}". Existing accounts: ${allUsers
        .map((item) => item.username)
        .join(", ")}`,
    );
  }

  if (!["agent", "owner"].includes(user.role)) {
    user.role = "agent";
    await user.save();
    console.log(`Promoted "${user.username}" to agent so it can own listings.`);
  }

  const ratesDoc = await getExchangeRates({ allowRefresh: false });
  let created = 0;
  let updated = 0;

  for (const template of listings) {
    const { coordinates, ...location } = template.location;
    const priceUsd = toUsd(template.regularPrice, template.currency, ratesDoc);
    const doc = {
      ...template,
      location: {
        ...location,
        coordinates,
        geo: { type: "Point", coordinates: [coordinates.lng, coordinates.lat] },
      },
      priceUsd,
      furnished: template.furnishing === "furnished",
      parking: Boolean(template.parking),
    };

    if (doc.type !== "rent") delete doc.rentPeriod;

    const existing = await Listing.findOne({
      userRef: user._id,
      name: doc.name,
    });

    await Listing.findOneAndUpdate(
      { userRef: user._id, name: doc.name },
      { $set: doc },
      {
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    if (existing) updated += 1;
    else created += 1;
  }

  const total = await Listing.countDocuments({ userRef: user._id });
  console.log(
    `Seed complete for "${user.username}": ${created} created, ${updated} updated, ${total} listings total.`,
  );
};

let releasePhotoWriter;
try {
  await main();
} catch (err) {
  console.error("Could not seed listings:", err.message);
  process.exitCode = 1;
} finally {
  try {
    await releasePhotoWriter?.();
  } finally {
    await mongoose.disconnect();
  }
}
