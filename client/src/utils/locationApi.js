const cache = new Map();

const fetchJson = async (url) => {
  const res = await fetch(url);

  if (!res.ok) {
    let message = "Could not load locations";
    try {
      const data = await res.json();
      message = data.message || message;
    } catch {
      // keep the default message
    }
    throw new Error(message);
  }

  return res.json();
};

const cached = async (key, url) => {
  if (!cache.has(key)) {
    cache.set(key, fetchJson(url));
  }

  try {
    return await cache.get(key);
  } catch (err) {
    cache.delete(key);
    throw err;
  }
};

export const getCountries = () =>
  cached("countries", "/api/locations/countries");

export const getRegions = (countryCode) =>
  cached(
    `regions:${countryCode}`,
    `/api/locations/regions?country=${encodeURIComponent(countryCode)}`,
  );

export const getCities = (regionId, query = "") =>
  cached(
    `cities:${regionId}:${query}`,
    `/api/locations/cities?region=${encodeURIComponent(regionId)}&limit=1000${
      query ? `&q=${encodeURIComponent(query)}` : ""
    }`,
  );

export const PREFERRED_COUNTRY_KEY = "aashiana.preferredCountry";
const LEGACY_PREFERRED_COUNTRY_KEY = "ferdous.preferredCountry";

export const detectCountryFromBrowser = () => {
  if (typeof navigator === "undefined") return "";

  const languages =
    navigator.languages && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];

  for (const language of languages) {
    if (!language) continue;

    try {
      const region = new Intl.Locale(language).region;
      if (region && region.length === 2) return region.toUpperCase();
    } catch {
      // fall through to a simple tag split
    }

    const parts = language.split("-");
    if (parts[1] && parts[1].length === 2) return parts[1].toUpperCase();
  }

  return "";
};

export const getPreferredCountry = () => {
  if (typeof window === "undefined") return "";

  return (
    window.localStorage.getItem(PREFERRED_COUNTRY_KEY) ||
    window.localStorage.getItem(LEGACY_PREFERRED_COUNTRY_KEY) ||
    detectCountryFromBrowser()
  );
};

export const savePreferredCountry = (countryCode) => {
  if (typeof window === "undefined" || !countryCode) return;
  window.localStorage.setItem(PREFERRED_COUNTRY_KEY, countryCode);
  window.localStorage.removeItem(LEGACY_PREFERRED_COUNTRY_KEY);
};
