import { SUPPORTED_CURRENCIES } from "./format.js";

export const SAVED_SEARCHES_PATH = "/saved?view=searches";
export const SAVED_SEARCHES_API = "/api/user/saved-searches";

export const isPropertySearchPath = (path) =>
  typeof path === "string" && /^\/(?:\?[^#\r\n]*)?$/.test(path);

export const getSavedSearchPath = (searchParams, priceCurrency) => {
  const params = new URLSearchParams(searchParams);
  params.delete("limit");
  params.delete("startIndex");
  if (params.get("minPrice") || params.get("maxPrice")) {
    const currency = params.get("priceCurrency");
    params.set(
      "priceCurrency",
      SUPPORTED_CURRENCIES.includes(currency) ? currency : priceCurrency,
    );
  } else {
    params.delete("priceCurrency");
  }
  params.sort();
  return params.size ? `/?${params.toString()}` : "/";
};
