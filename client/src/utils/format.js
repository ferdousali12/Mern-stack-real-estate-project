const DEFAULT_LOCALE = "en-US";
const CURRENCY_LOCALE_KEY = "aashiana.displayCurrency";
const LEGACY_CURRENCY_LOCALE_KEY = "ferdous.displayCurrency";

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

const SOUTH_ASIAN_CURRENCIES = new Set(["PKR", "INR", "BDT", "NPR", "LKR"]);
const SOUTH_ASIAN_GROUPS = [
  { value: 10000000, label: "crore" },
  { value: 100000, label: "lakh" },
];

export const getPreferredCurrency = () => {
  if (typeof window === "undefined") return "USD";
  const stored =
    window.localStorage.getItem(CURRENCY_LOCALE_KEY) ||
    window.localStorage.getItem(LEGACY_CURRENCY_LOCALE_KEY);
  return SUPPORTED_CURRENCIES.includes(stored) ? stored : "USD";
};

export const savePreferredCurrency = (currency) => {
  if (typeof window === "undefined") return;
  if (!SUPPORTED_CURRENCIES.includes(currency)) return;
  window.localStorage.setItem(CURRENCY_LOCALE_KEY, currency);
  window.localStorage.removeItem(LEGACY_CURRENCY_LOCALE_KEY);
};

export const formatNumber = (value, locale = DEFAULT_LOCALE, options = {}) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  try {
    return new Intl.NumberFormat(locale, options).format(number);
  } catch {
    return String(number);
  }
};

const formatCurrencyCode = (value, currency, locale) => {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `${currency} ${formatNumber(value, locale)}`;
  }
};

const formatSouthAsian = (amount, currency, locale) => {
  const abs = Math.abs(amount);
  const group = SOUTH_ASIAN_GROUPS.find((item) => abs >= item.value);
  if (!group) {
    return { text: formatCurrencyCode(amount, currency, locale), suffix: "" };
  }
  const scaled = amount / group.value;
  const number = formatNumber(scaled, locale, {
    maximumFractionDigits: scaled < 10 ? 2 : 1,
  });
  return {
    text: `${currency} ${number} ${group.label}`,
    suffix: ` (${formatCurrencyCode(amount, currency, locale)})`,
  };
};

export const formatMoney = (amount, currency = "USD", locale = DEFAULT_LOCALE) => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "—";
  const code = String(currency || "USD").toUpperCase();
  if (SOUTH_ASIAN_CURRENCIES.has(code)) {
    const formatted = formatSouthAsian(value, code, locale);
    return `${formatted.text}${formatted.suffix}`;
  }
  return formatCurrencyCode(value, code, locale);
};

export const formatConvertedMoney = (
  amount,
  currency,
  displayCurrency,
  rates,
  locale = DEFAULT_LOCALE,
) => {
  const original = formatMoney(amount, currency, locale);
  const code = String(currency || "USD").toUpperCase();
  const target = String(displayCurrency || "USD").toUpperCase();
  if (!rates || code === target) return original;
  const fromRate = code === "USD" ? 1 : Number(rates[code]);
  const toRate = target === "USD" ? 1 : Number(rates[target]);
  const numericAmount = Number(amount);
  if (
    !Number.isFinite(numericAmount) ||
    !Number.isFinite(fromRate) ||
    !Number.isFinite(toRate) ||
    fromRate <= 0 ||
    toRate <= 0
  ) {
    return original;
  }
  const converted = (numericAmount / fromRate) * toRate;
  return `${original} (about ${formatCurrencyCode(converted, target, locale)})`;
};

export const formatDate = (value, locale = DEFAULT_LOCALE, options = {}) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium", ...options }).format(
      date,
    );
  } catch {
    return date.toDateString();
  }
};

// Square meters per 1 display unit (exact where practical).
const SQFT_TO_SQM = 0.09290304;
const AREA_UNITS = {
  sqm: { label: "sq m", sqmPerUnit: 1 },
  sqft: { label: "sq ft", sqmPerUnit: SQFT_TO_SQM },
  marla: { label: "marla", sqmPerUnit: 272.25 * SQFT_TO_SQM }, // 1 marla = 272.25 sq ft (PK standard)
  kanal: { label: "kanal", sqmPerUnit: 5445 * SQFT_TO_SQM }, // 20 marla
  acre: { label: "acre", sqmPerUnit: 43560 * SQFT_TO_SQM },
  hectare: { label: "ha", sqmPerUnit: 10000 },
};

export const AREA_UNIT_OPTIONS = Object.entries(AREA_UNITS).map(([value, { label }]) => ({
  value,
  label,
}));

export const toSquareMeters = (value, unit = "sqm") => {
  const number = Number(value);
  const config = AREA_UNITS[unit] || AREA_UNITS.sqm;
  if (!Number.isFinite(number)) return undefined;
  return number * config.sqmPerUnit;
};

export const fromSquareMeters = (squareMeters, unit = "sqm") => {
  const number = Number(squareMeters);
  const config = AREA_UNITS[unit] || AREA_UNITS.sqm;
  if (!Number.isFinite(number)) return undefined;
  return number / config.sqmPerUnit;
};

export const formatArea = (squareMeters, unit = "sqm", locale = DEFAULT_LOCALE) => {
  const converted = fromSquareMeters(squareMeters, unit);
  if (converted === undefined) return "—";
  return `${formatNumber(converted, locale, {
    maximumFractionDigits: Math.abs(converted) < 10 ? 2 : 0,
  })} ${(AREA_UNITS[unit] || AREA_UNITS.sqm).label}`;
};

export const RENT_PERIOD_LABELS = {
  month: "/ month",
  week: "/ week",
  year: "/ year",
  night: "/ night",
};

export const PROPERTY_KIND_LABELS = {
  house: "House",
  apartment: "Apartment",
  villa: "Villa",
  townhouse: "Townhouse",
  plot: "Plot / Land",
  commercial: "Commercial",
  office: "Office",
  shop: "Shop",
  warehouse: "Warehouse",
};
