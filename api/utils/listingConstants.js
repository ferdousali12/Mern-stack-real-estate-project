export const SUPPORTED_CURRENCIES = [
  "USD",
  "GBP",
  "EUR",
  "AED",
  "PKR",
  "INR",
  "BDT",
  "NPR",
  "LKR",
  "SAR",
  "QAR",
  "CAD",
  "AUD",
];

export const DEFAULT_CURRENCY = "USD";

export const RENT_PERIODS = ["month", "week", "year", "night"];

export const PROPERTY_KINDS = [
  "house",
  "apartment",
  "villa",
  "townhouse",
  "plot",
  "commercial",
  "office",
  "shop",
  "warehouse",
];

export const LISTING_STATUSES = [
  "draft",
  "pending",
  "active",
  "sold",
  "rented",
  "archived",
];

export const FURNISHING_OPTIONS = ["unfurnished", "semi", "furnished"];

export const isSupportedCurrency = (value) =>
  SUPPORTED_CURRENCIES.includes(String(value || "").toUpperCase());
