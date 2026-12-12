export const SAVED_SEARCHES_PATH = "/saved?view=searches";
export const SAVED_SEARCHES_API = "/api/user/saved-searches";

export const isPropertySearchPath = (path) =>
  typeof path === "string" && /^\/(?:\?[^#\r\n]*)?$/.test(path);

export const getSavedSearchPath = (searchParams, priceCurrency) => {
  const params = new URLSearchParams(searchParams);
  params.delete("limit");
  params.delete("startIndex");
  if (params.get("minPrice") || params.get("maxPrice")) {
    params.set("priceCurrency", priceCurrency);
  } else {
    params.delete("priceCurrency");
  }
  params.sort();
  return params.size ? `/?${params.toString()}` : "/";
};
