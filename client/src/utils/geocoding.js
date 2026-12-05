const PROVIDER = (
  import.meta.env.VITE_GEOCODER_PROVIDER || "nominatim"
).toLowerCase();
const NOMINATIM_URL =
  import.meta.env.VITE_NOMINATIM_URL || "https://nominatim.openstreetmap.org";
const NOMINATIM_EMAIL = import.meta.env.VITE_NOMINATIM_EMAIL || "";
const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || "";

const CACHE_LIMIT = 100;
const cache = new Map();
const RESULT_LIMIT = 5;
const NOMINATIM_MIN_INTERVAL_MS = 1100;

let lastNominatimRequest = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const waitForNominatimSlot = async () => {
  const elapsed = Date.now() - lastNominatimRequest;
  const remaining = NOMINATIM_MIN_INTERVAL_MS - elapsed;

  if (remaining > 0) await sleep(remaining);

  lastNominatimRequest = Date.now();
};

const trim = (value) => (typeof value === "string" ? value.trim() : "");

const toResult = ({
  label,
  lat,
  lng,
  countryCode,
  region,
  city,
  area,
  street,
  postalCode,
}) => {
  const latitude = Number(lat);
  const longitude = Number(lng);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  return {
    label: label || [street, city, region, countryCode].filter(Boolean).join(", "),
    lat: latitude,
    lng: longitude,
    countryCode: trim(countryCode).toUpperCase(),
    region: trim(region),
    city: trim(city),
    area: trim(area),
    street: trim(street),
    postalCode: trim(postalCode),
  };
};

const nominatimSearch = async (query, { countryCode, signal } = {}) => {
  await waitForNominatimSlot();

  const params = new URLSearchParams({
    format: "jsonv2",
    addressdetails: "1",
    limit: String(RESULT_LIMIT),
    q: query,
    "accept-language": navigator.language || "en",
  });

  if (countryCode) params.set("countrycodes", countryCode.toLowerCase());
  if (NOMINATIM_EMAIL) params.set("email", NOMINATIM_EMAIL);

  const res = await fetch(`${NOMINATIM_URL}/search?${params.toString()}`, {
    signal,
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error("Address search is unavailable right now.");
  }

  const data = await res.json();

  return data
    .map((item) => {
      const address = item.address || {};
      return toResult({
        label: item.display_name,
        lat: item.lat,
        lng: item.lon,
        countryCode: address.country_code,
        region:
          address.state || address.state_district || address.region || "",
        city:
          address.city ||
          address.town ||
          address.village ||
          address.municipality ||
          address.county ||
          "",
        area:
          address.suburb ||
          address.neighbourhood ||
          address.city_district ||
          address.quarter ||
          "",
        street:
          [address.house_number, address.road].filter(Boolean).join(" ") ||
          address.pedestrian ||
          "",
        postalCode: address.postcode,
      });
    })
    .filter(Boolean);
};

const googleSearch = async (query, { countryCode, signal } = {}) => {
  const params = new URLSearchParams({
    address: query,
    key: GOOGLE_KEY,
  });

  if (countryCode) params.set("components", `country:${countryCode}`);

  const res = await fetch(
    `https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`,
    { signal },
  );

  if (!res.ok) throw new Error("Address search is unavailable right now.");

  const data = await res.json();

  if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
    throw new Error(data.error_message || "Address search failed.");
  }

  return (data.results || []).slice(0, RESULT_LIMIT).map((item) => {
    const component = (type) =>
      item.address_components?.find((part) => part.types.includes(type));

    const streetNumber = trim(component("street_number")?.long_name);
    const route = trim(component("route")?.long_name);
    const location = item.geometry?.location;

    return toResult({
      label: item.formatted_address,
      lat: location?.lat,
      lng: location?.lng,
      countryCode: component("country")?.short_name,
      region:
        component("administrative_area_level_1")?.long_name || "",
      city:
        component("locality")?.long_name ||
        component("administrative_area_level_2")?.long_name ||
        "",
      area:
        component("sublocality")?.long_name ||
        component("neighborhood")?.long_name ||
        "",
      street: [streetNumber, route].filter(Boolean).join(" "),
      postalCode: component("postal_code")?.long_name,
    });
  }).filter(Boolean);
};

const mapboxSearch = async (query, { countryCode, signal } = {}) => {
  const params = new URLSearchParams({
    access_token: MAPBOX_TOKEN,
    limit: String(RESULT_LIMIT),
    types: "address,place,locality,neighborhood",
  });

  if (countryCode) params.set("country", countryCode.toLowerCase());

  const res = await fetch(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
      query,
    )}.json?${params.toString()}`,
    { signal },
  );

  if (!res.ok) throw new Error("Address search is unavailable right now.");

  const data = await res.json();
  const contextValue = (item, prefix) =>
    item.context?.find((part) => part.id.startsWith(prefix))?.text || "";

  return (data.features || []).map((item) => {
    const [lng, lat] = item.center || [];

    return toResult({
      label: item.place_name,
      lat,
      lng,
      countryCode: contextValue(item, "country") && item.context
        ? item.context.find((part) => part.id.startsWith("country"))?.short_code
        : "",
      region: contextValue(item, "region"),
      city: item.place_type?.includes("place") ? item.text : contextValue(item, "place"),
      area: contextValue(item, "neighborhood") || contextValue(item, "locality"),
      street: item.place_type?.includes("address") ? item.text : "",
      postalCode: contextValue(item, "postcode"),
    });
  }).filter(Boolean);
};

const remember = (key, results) => {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  cache.set(key, results);
};

export const geocoderProvider =
  (PROVIDER === "google" && GOOGLE_KEY) ||
  (PROVIDER === "mapbox" && MAPBOX_TOKEN)
    ? PROVIDER
    : "nominatim";

export const searchAddress = async (query, options = {}) => {
  const trimmed = query.trim();

  if (trimmed.length < 3) return [];

  const key = `${geocoderProvider}:${options.countryCode || ""}:${trimmed.toLowerCase()}`;

  if (cache.has(key)) return cache.get(key);

  let results;

  try {
    if (geocoderProvider === "google") {
      results = await googleSearch(trimmed, options);
    } else if (geocoderProvider === "mapbox") {
      results = await mapboxSearch(trimmed, options);
    } else {
      results = await nominatimSearch(trimmed, options);
    }
  } catch (err) {
    if (err.name === "AbortError") throw err;

    // Keep a working fallback when a configured provider is unavailable.
    if (geocoderProvider !== "nominatim") {
      results = await nominatimSearch(trimmed, options);
    } else {
      throw err;
    }
  }

  remember(key, results);
  return results;
};
