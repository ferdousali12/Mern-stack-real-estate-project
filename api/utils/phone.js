import { parsePhoneNumberFromString } from "libphonenumber-js";

/**
 * Validate and normalize a phone number to E.164 (e.g. +923001234567).
 * Returns "" for an empty value and null when the value is not a valid
 * international number, so callers can tell "cleared" from "invalid".
 */
export const normalizePhone = (value) => {
  if (value === undefined || value === null) return "";
  const raw = String(value).trim();
  if (!raw) return "";

  const parsed = parsePhoneNumberFromString(raw);
  if (!parsed || !parsed.isValid()) return null;

  return parsed.number;
};

export const isValidPhone = (value) => normalizePhone(value) !== null;

export const phoneDigits = (value) => String(value || "").replace(/[^\d]/g, "");

export const normalizeLanguages = (value) => {
  const source = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];

  return [
    ...new Set(source.map((item) => String(item).trim()).filter(Boolean)),
  ].slice(0, 10);
};
