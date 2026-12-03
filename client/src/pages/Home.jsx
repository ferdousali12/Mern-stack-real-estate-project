import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { friendlyErrorMessage } from "../utils/errors.js";
import { formatMoney } from "../utils/format.js";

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

const DEFAULT_FILTERS = {
  type: "all",
  offer: "",
  furnished: "",
  parking: "",
  minPrice: "",
  maxPrice: "",
  beds: "",
  baths: "",
  sort: "createdAt_desc",
};

const readFilters = (params) => ({
  type: params.get("type") || "all",
  offer: params.get("offer") || "",
  furnished: params.get("furnished") || "",
  parking: params.get("parking") || "",
  minPrice: params.get("minPrice") || "",
  maxPrice: params.get("maxPrice") || "",
  beds: params.get("beds") || "",
  baths: params.get("baths") || "",
  sort: params.get("sort") || "createdAt_desc",
});

export const Home = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const filtersKey = searchParams.toString();
  const searchTerm = searchParams.get("searchTerm") || "";
  const [filters, setFilters] = useState(() => readFilters(searchParams));
  const [syncedFiltersKey, setSyncedFiltersKey] = useState(filtersKey);
  const [listings, setListings] = useState([]);
  const [total, setTotal] = useState(0);
  const [startIndex, setStartIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  // Keep the form in sync when the URL changes (search box, back button, etc).
  if (filtersKey !== syncedFiltersKey) {
    setSyncedFiltersKey(filtersKey);
    setFilters(readFilters(new URLSearchParams(filtersKey)));
    setListings([]);
    setStartIndex(0);
  }

  useEffect(() => {
    const controller = new AbortController();
    const isFirstPage = startIndex === 0;

    const fetchListings = async () => {
      try {
        if (isFirstPage) {
          setLoading(true);
          setError(null);
        } else {
          setLoadingMore(true);
        }

        const params = new URLSearchParams(filtersKey);
        params.set("limit", String(LIST_LIMIT));
        params.set("startIndex", String(startIndex));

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
  }, [filtersKey, startIndex]);

  const updateFilter = (key) => (event) => {
    const value =
      event.target.type === "checkbox"
        ? event.target.checked
          ? "true"
          : ""
        : event.target.value;

    setFilters((current) => ({ ...current, [key]: value }));
  };

  const handleApply = (event) => {
    event.preventDefault();

    const params = new URLSearchParams();
    if (searchTerm) params.set("searchTerm", searchTerm);

    for (const [key, value] of Object.entries(filters)) {
      if (!value || value === DEFAULT_FILTERS[key]) continue;
      params.set(key, value);
    }

    setSearchParams(params);
  };

  const handleClear = () => {
    const params = new URLSearchParams();
    if (searchTerm) params.set("searchTerm", searchTerm);
    setSearchParams(params);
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

        <fieldset className="flex flex-col gap-2 text-sm text-slate-700">
          <legend className="mb-1">Price range</legend>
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
          className="bg-slate-700 text-white rounded p-2 hover:bg-slate-800"
        >
          Apply filters
        </button>
      </form>

      <section className="flex-1 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold">Find your next place</h1>
          <p className="text-slate-600">
            {searchTerm
              ? `Showing results for "${searchTerm}"`
              : "Browse the latest properties below."}
          </p>
        </div>

        {loading ? (
          <p className="text-center p-10">Loading listings...</p>
        ) : error ? (
          <p className="text-center p-10 text-red-500">{error}</p>
        ) : listings.length === 0 ? (
          <p className="text-slate-600">
            No listings found. Try widening your filters.
          </p>
        ) : (
          <>
            <p className="text-sm text-slate-600">
              Showing {listings.length} of {total} listing
              {total === 1 ? "" : "s"}
            </p>

            <div className="flex flex-wrap gap-6">
              {listings.map((listing) => (
                <Link
                  key={listing._id}
                  to={`/listing/${listing._id}`}
                  className="w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)] border rounded-lg overflow-hidden bg-white hover:shadow-lg transition"
                >
                  <div className="h-52 bg-slate-200">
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
                  <div className="p-3 flex flex-col gap-2">
                    <h2 className="font-semibold truncate">{listing.name}</h2>
                    <p className="text-sm text-slate-600 truncate">
                      {listing.address}
                    </p>
                    <p className="font-semibold text-slate-800">
                      {formatMoney(
                        listing.discountPrice || listing.regularPrice,
                      )}
                      {listing.type === "rent" && " / month"}
                    </p>
                    <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                      <span>{listing.beds} beds</span>
                      <span>{listing.baths} baths</span>
                      {listing.parking && <span>Parking</span>}
                      {listing.furnished && <span>Furnished</span>}
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {listings.length < total && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setStartIndex(listings.length)}
                  disabled={loadingMore}
                  className="border border-slate-300 bg-white px-5 py-2 rounded-lg hover:bg-slate-50 disabled:opacity-60"
                >
                  {loadingMore ? "Loading..." : "Load more listings"}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
