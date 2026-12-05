import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { usePreferences } from "../context/preferences-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import {
  formatConvertedMoney,
  PROPERTY_KIND_LABELS,
  RENT_PERIOD_LABELS,
} from "../utils/format.js";
import { getCountries } from "../utils/locationApi.js";

const LIST_LIMIT = 12;

const BED_BATH_OPTIONS = ["1", "2", "3", "4", "5"];

const CHECKBOX_FILTERS = [
  { key: "offer", label: "Special offer" },
  { key: "furnished", label: "Furnished" },
  { key: "parking", label: "Parking" },
];

const SORT_OPTIONS = [
  { value: "createdAt_desc", label: "Newest first" },
  { value: "createdAt_asc", label: "Oldest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

const PROPERTY_KIND_OPTIONS = [
  { value: "", label: "Any kind" },
  ...Object.entries(PROPERTY_KIND_LABELS).map(([value, label]) => ({
    value,
    label,
  })),
];

const RENT_PERIOD_OPTIONS = [
  { value: "", label: "Any period" },
  { value: "month", label: "Monthly" },
  { value: "week", label: "Weekly" },
  { value: "year", label: "Yearly" },
  { value: "night", label: "Nightly" },
];

const DEFAULT_FILTERS = {
  type: "all",
  country: "",
  offer: "",
  furnished: "",
  parking: "",
  minPrice: "",
  maxPrice: "",
  beds: "",
  baths: "",
  propertyKind: "",
  rentPeriod: "",
  lat: "",
  lng: "",
  radiusKm: "",
  sort: "createdAt_desc",
};

const readFilters = (params) => ({
  type: params.get("type") || "all",
  country: params.get("country") || "",
  offer: params.get("offer") || "",
  furnished: params.get("furnished") || "",
  parking: params.get("parking") || "",
  minPrice: params.get("minPrice") || "",
  maxPrice: params.get("maxPrice") || "",
  beds: params.get("beds") || "",
  baths: params.get("baths") || "",
  propertyKind: params.get("propertyKind") || "",
  rentPeriod: params.get("rentPeriod") || "",
  lat: params.get("lat") || "",
  lng: params.get("lng") || "",
  radiusKm: params.get("radiusKm") || "",
  sort: params.get("sort") || "createdAt_desc",
});

export const Home = () => {
  const { displayCurrency, rates } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchTerm = searchParams.get("searchTerm") || "";

  const filtersKey = [
    searchTerm,
    searchParams.get("type") || "all",
    searchParams.get("country") || "",
    searchParams.get("offer") || "",
    searchParams.get("furnished") || "",
    searchParams.get("parking") || "",
    searchParams.get("minPrice") || "",
    searchParams.get("maxPrice") || "",
    searchParams.get("beds") || "",
    searchParams.get("baths") || "",
    searchParams.get("propertyKind") || "",
    searchParams.get("rentPeriod") || "",
    searchParams.get("lat") || "",
    searchParams.get("lng") || "",
    searchParams.get("radiusKm") || "",
    searchParams.get("sort") || "createdAt_desc",
  ].join("|");

  const [filters, setFilters] = useState(() => readFilters(searchParams));
  const [listings, setListings] = useState([]);
  const [total, setTotal] = useState(0);
  const [startIndex, setStartIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [countries, setCountries] = useState([]);
  const [locating, setLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState("");

  useEffect(() => {
    getCountries()
      .then(setCountries)
      .catch(() => {
        // Country filter stays usable as a plain text-free select fallback.
      });
  }, []);

  useEffect(() => {
    setFilters(readFilters(searchParams));
    setStartIndex(0);
  }, [searchParams, filtersKey]);

  useEffect(() => {
    const controller = new AbortController();
    const isFirstPage = startIndex === 0;

    const fetchListings = async () => {
      try {
        if (isFirstPage) {
          setLoading(true);
        } else {
          setLoadingMore(true);
        }
        setError(null);

        const params = new URLSearchParams(searchParams);
        params.set("limit", String(LIST_LIMIT));
        params.set("startIndex", String(startIndex));

        // Price filters are interpreted in the visitor's selected display currency.
        if (params.get("minPrice") || params.get("maxPrice")) {
          params.set("priceCurrency", displayCurrency);
        }

        const res = await fetch(`/api/listing/get?${params.toString()}`, {
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error("Could not load listings");
        }

        const data = await res.json();
        const page = data.listings || [];

        setListings((current) => (isFirstPage ? page : [...current, ...page]));
        setTotal(data.total ?? page.length);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(friendlyErrorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    };

    fetchListings();

    return () => controller.abort();
  }, [filtersKey, startIndex, searchParams, displayCurrency]);

  const updateFilter = (key) => (event) => {
    const value =
      event.target.type === "checkbox"
        ? event.target.checked
          ? "true"
          : ""
        : event.target.value;

    setFilters((current) => ({ ...current, [key]: value }));
  };

  const applyFilters = (nextFilters) => {
    const params = new URLSearchParams();
    if (searchTerm) params.set("searchTerm", searchTerm);

    for (const [key, value] of Object.entries(nextFilters)) {
      if (!value || value === DEFAULT_FILTERS[key]) continue;
      params.set(key, value);
    }

    setSearchParams(params);
  };

  const handleApply = (event) => {
    event.preventDefault();
    applyFilters(filters);
  };

  const handleClear = () => {
    const params = new URLSearchParams();
    if (searchTerm) params.set("searchTerm", searchTerm);
    setSearchParams(params);
    setLocationStatus("");
  };

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      setLocationStatus("Geolocation is not supported by this browser.");
      return;
    }

    setLocating(true);
    setLocationStatus("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = {
          ...filters,
          lat: String(position.coords.latitude),
          lng: String(position.coords.longitude),
          radiusKm: filters.radiusKm || "50",
        };
        setFilters(next);
        applyFilters(next);
        setLocating(false);
        setLocationStatus("Showing listings near your current location.");
      },
      () => {
        setLocating(false);
        setLocationStatus(
          "Could not access your location. Check browser permissions.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  const handleClearNearMe = () => {
    const next = { ...filters, lat: "", lng: "", radiusKm: "" };
    setFilters(next);
    applyFilters(next);
    setLocationStatus("");
  };

  return (
    <div className="max-w-6xl mx-auto p-3 py-7 flex flex-col gap-6 lg:flex-row lg:items-start">
      <form
        onSubmit={handleApply}
        className="bg-white border rounded-lg p-4 flex flex-col gap-5 lg:w-72 lg:shrink-0"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-lg">Filters</h2>
          <button
            type="button"
            onClick={handleClear}
            className="text-sm text-slate-600 hover:underline"
          >
            Clear
          </button>
        </div>

        <label className="flex flex-col gap-1 text-sm text-slate-700">
          Listing type
          <select
            value={filters.type}
            onChange={updateFilter("type")}
            className="border rounded p-2 bg-white"
          >
            <option value="all">Any</option>
            <option value="rent">For rent</option>
            <option value="sale">For sale</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-slate-700">
          Property kind
          <select
            value={filters.propertyKind}
            onChange={updateFilter("propertyKind")}
            className="border rounded p-2 bg-white"
          >
            {PROPERTY_KIND_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-slate-700">
          Country
          <select
            value={filters.country}
            onChange={updateFilter("country")}
            className="border rounded p-2 bg-white"
          >
            <option value="">Any country</option>
            {countries.map((country) => (
              <option key={country.code} value={country.code}>
                {country.flag} {country.name}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="flex flex-col gap-2 text-sm text-slate-700">
          <legend className="mb-1">Price range ({displayCurrency})</legend>
          <div className="flex gap-2">
            <input
              type="number"
              min="0"
              placeholder="Min"
              aria-label="Minimum price"
              value={filters.minPrice}
              onChange={updateFilter("minPrice")}
              className="border rounded p-2 w-1/2"
            />
            <input
              type="number"
              min="0"
              placeholder="Max"
              aria-label="Maximum price"
              value={filters.maxPrice}
              onChange={updateFilter("maxPrice")}
              className="border rounded p-2 w-1/2"
            />
          </div>
        </fieldset>

        <div className="flex gap-2 text-sm text-slate-700">
          <label className="flex flex-col gap-1 w-1/2">
            Bedrooms
            <select
              value={filters.beds}
              onChange={updateFilter("beds")}
              className="border rounded p-2 bg-white"
            >
              <option value="">Any</option>
              {BED_BATH_OPTIONS.map((count) => (
                <option key={count} value={count}>
                  {count}+
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 w-1/2">
            Bathrooms
            <select
              value={filters.baths}
              onChange={updateFilter("baths")}
              className="border rounded p-2 bg-white"
            >
              <option value="">Any</option>
              {BED_BATH_OPTIONS.map((count) => (
                <option key={count} value={count}>
                  {count}+
                </option>
              ))}
            </select>
          </label>
        </div>

        {filters.type === "rent" && (
          <label className="flex flex-col gap-1 text-sm text-slate-700">
            Rent period
            <select
              value={filters.rentPeriod}
              onChange={updateFilter("rentPeriod")}
              className="border rounded p-2 bg-white"
            >
              {RENT_PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        )}

        <fieldset className="flex flex-col gap-2 text-sm text-slate-700">
          <legend className="mb-1">Features</legend>
          {CHECKBOX_FILTERS.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={filters[key] === "true"}
                onChange={updateFilter(key)}
                className="accent-slate-700"
              />
              {label}
            </label>
          ))}
        </fieldset>

        <fieldset className="flex flex-col gap-2 text-sm text-slate-700">
          <legend className="mb-1">Near me</legend>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleNearMe}
              disabled={locating}
              className="flex-1 border border-slate-300 bg-white rounded p-2 hover:bg-slate-50 disabled:opacity-60"
            >
              {locating ? "Locating..." : "Use my location"}
            </button>
            {filters.lat && filters.lng && (
              <button
                type="button"
                onClick={handleClearNearMe}
                className="border border-slate-300 bg-white rounded p-2 hover:bg-slate-50"
              >
                Clear
              </button>
            )}
          </div>
          {filters.lat && filters.lng && (
            <label className="flex items-center gap-2">
              Within
              <select
                value={filters.radiusKm || "50"}
                onChange={updateFilter("radiusKm")}
                className="border rounded p-1 bg-white"
              >
                {[10, 25, 50, 100, 250].map((km) => (
                  <option key={km} value={String(km)}>
                    {km} km
                  </option>
                ))}
              </select>
            </label>
          )}
          {locationStatus && (
            <p className="text-xs text-slate-600" role="status">
              {locationStatus}
            </p>
          )}
        </fieldset>

        <label className="flex flex-col gap-1 text-sm text-slate-700">
          Sort by
          <select
            value={filters.sort}
            onChange={updateFilter("sort")}
            className="border rounded p-2 bg-white"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          className="bg-slate-700 text-white p-2 rounded-lg uppercase text-sm hover:opacity-95"
        >
          Apply filters
        </button>
      </form>

      <div className="flex-1 flex flex-col gap-4 min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-3xl font-semibold">Listings</h1>
            {searchTerm && (
              <p className="text-slate-600">
                Results for &ldquo;{searchTerm}&rdquo;
              </p>
            )}
          </div>
          <p className="text-sm text-slate-600">
            {loading ? "Loading..." : `${total} result${total === 1 ? "" : "s"}`}
          </p>
        </div>

        {loading ? (
          <p className="text-slate-600" aria-live="polite">
            Loading listings...
          </p>
        ) : error ? (
          <p className="text-red-500" role="alert">
            {error}
          </p>
        ) : listings.length === 0 ? (
          <p className="text-slate-600">
            No listings match these filters. Try widening your search.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {listings.map((listing) => {
              const price = listing.offer
                ? listing.discountPrice
                : listing.regularPrice;
              const period =
                listing.type === "rent"
                  ? RENT_PERIOD_LABELS[listing.rentPeriod] || "/ month"
                  : "";

              return (
                <Link
                  key={listing._id}
                  to={`/listing/${listing._id}`}
                  className="bg-white border rounded-lg overflow-hidden hover:shadow-md transition-shadow"
                >
                  <div className="h-44 bg-slate-200">
                    {listing.images?.length > 0 ? (
                      <img
                        src={listing.images[0]}
                        alt={listing.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-500">
                        No image
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex flex-col gap-2">
                    <p className="font-semibold truncate">{listing.name}</p>
                    <p className="text-sm text-slate-600 truncate">
                      {[listing.location?.city, listing.location?.region, listing.location?.country]
                        .filter(Boolean)
                        .join(", ") || listing.address}
                    </p>
                    <p className="font-semibold text-slate-800">
                      {formatConvertedMoney(
                        price,
                        listing.currency || "USD",
                        displayCurrency,
                        rates,
                      )}{" "}
                      {period}
                    </p>
                    <div className="flex gap-3 text-sm text-slate-700 flex-wrap">
                      <span>{listing.beds} bed</span>
                      <span>{listing.baths} bath</span>
                      <span className="capitalize">{listing.type}</span>
                      {listing.propertyKind && (
                        <span className="capitalize">{listing.propertyKind}</span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {!loading && !error && listings.length < total && (
          <button
            type="button"
            onClick={() => setStartIndex((current) => current + LIST_LIMIT)}
            disabled={loadingMore}
            className="self-center border border-slate-300 bg-white px-4 py-2 rounded-lg text-sm hover:bg-slate-50 disabled:opacity-60"
          >
            {loadingMore ? "Loading more..." : "Load more"}
          </button>
        )}
      </div>
    </div>
  );
};
