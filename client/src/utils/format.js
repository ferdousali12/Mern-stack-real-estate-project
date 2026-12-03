const DEFAULT_LOCALE = "en-US";

export const formatNumber = (value, locale = DEFAULT_LOCALE, options = {}) => {
  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  try {
    return new Intl.NumberFormat(locale, options).format(number);
  } catch {
    return String(number);
  }
};

export const formatMoney = (
  amount,
  currency = "USD",
  locale = DEFAULT_LOCALE,
) => {
  const value = Number(amount);

  if (!Number.isFinite(value)) return "—";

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

export const formatDate = (
  value,
  locale = DEFAULT_LOCALE,
  options = {},
) => {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      ...options,
    }).format(date);
  } catch {
    return date.toDateString();
  }
};

const AREA_UNITS = {
  sqm: { label: "sq m", factor: 1 },
  sqft: { label: "sq ft", factor: 10.7639 },
  marla: { label: "marla", factor: 25.2929 },
  kanal: { label: "kanal", factor: 505.857 },
  acre: { label: "acre", factor: 4046.86 },
  hectare: { label: "ha", factor: 10000 },
};

export const formatArea = (
  squareMeters,
  unit = "sqm",
  locale = DEFAULT_LOCALE,
) => {
  const value = Number(squareMeters);
  const config = AREA_UNITS[unit] || AREA_UNITS.sqm;

  if (!Number.isFinite(value)) return "—";

  const converted = value / config.factor;

  return `${formatNumber(converted, locale, {
    maximumFractionDigits: converted < 10 ? 2 : 0,
  })} ${config.label}`;
};

export const AREA_UNIT_OPTIONS = Object.entries(AREA_UNITS).map(
  ([value, { label }]) => ({ value, label }),
);
