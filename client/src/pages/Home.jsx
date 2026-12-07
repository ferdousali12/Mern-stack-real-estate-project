import { useEffect, useState } from "react";
import {
  FaArrowRight,
  FaBath,
  FaBed,
  FaCheckCircle,
  FaFilter,
  FaHome,
  FaMapMarkerAlt,
  FaSearch,
  FaTimes,
} from "react-icons/fa";
import { useSearchParams } from "react-router-dom";
import { ListingCard } from "../components/ListingCard.jsx";
import { usePreferences } from "../context/preferences-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { PROPERTY_KIND_LABELS } from "../utils/format.js";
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

const POPULAR_SEARCHES = [
  "Peshawar",
  "Islamabad",
  "Lahore",
  "Karachi",
  "Dubai",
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
  const { displayCurrency } = usePreferences();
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

  const [listings, setListings] = useState([]);
  const [total, setTotal] = useState(0);
  const [startIndex, setStartIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [countries, setCountries] = useState([]);
  const [locating, setLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const [uiState, setUiState] = useState(() => ({
    key: filtersKey,
    filters: readFilters(searchParams),
    heroQuery: searchTerm,
  }));

  // Reset the filter panel and pagination when the URL changes, derived during
  // render instead of inside an effect.
  if (uiState.key !== filtersKey) {
    setUiState({
      key: filtersKey,
      filters: readFilters(searchParams),
      heroQuery: searchTerm,
    });
    setStartIndex(0);
  }

  const filters = uiState.filters;
  const heroQuery = uiState.heroQuery;

  const setFilters = (updater) =>
    setUiState((current) => ({
      ...current,
      filters:
        typeof updater === "function" ? updater(current.filters) : updater,
    }));

  const setHeroQuery = (updater) =>
    setUiState((current) => ({
      ...current,
      heroQuery:
        typeof updater === "function" ? updater(current.heroQuery) : updater,
    }));

  useEffect(() => {
    getCountries()
      .then(setCountries)
      .catch(() => {
        // Country filter stays usable as a plain select fallback.
      });
  }, []);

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
    setShowFilters(false);
  };

  const handleClear = () => {
    const params = new URLSearchParams();
    if (searchTerm) params.set("searchTerm", searchTerm);
    setSearchParams(params);
    setLocationStatus("");
    setShowFilters(false);
  };

  const handleHeroSearch = (event) => {
    event.preventDefault();
    const term = heroQuery.trim();
    setSearchParams(term ? { searchTerm: term } : {});
  };

  const handlePopularSearch = (term) => {
    setHeroQuery(term);
    setSearchParams({ searchTerm: term });
  };

  const handleSortChange = (event) => {
    const next = { ...filters, sort: event.target.value };
    setFilters(next);
    applyFilters(next);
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

  const activeFilterCount = Object.entries(filters).filter(
    ([key, value]) => key !== "sort" && value && value !== DEFAULT_FILTERS[key],
  ).length;

  const filterForm = (
    <form
      onSubmit={handleApply}
      className="card flex flex-col gap-5 p-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700">
            <FaFilter aria-hidden="true" />
          </span>
          <h2 className="font-display text-base font-bold text-slate-900">
            Filters
          </h2>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleClear}
          className="text-xs font-semibold text-slate-500 transition hover:text-brand-700"
        >
          Reset all
        </button>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="field-label">Listing type</span>
        <select
          value={filters.type}
          onChange={updateFilter("type")}
          className="field"
        >
          <option value="all">Any</option>
          <option value="rent">For rent</option>
          <option value="sale">For sale</option>
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="field-label">Property kind</span>
        <select
          value={filters.propertyKind}
          onChange={updateFilter("propertyKind")}
          className="field"
        >
          {PROPERTY_KIND_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="field-label">Country</span>
        <select
          value={filters.country}
          onChange={updateFilter("country")}
          className="field"
        >
          <option value="">Any country</option>
          {countries.map((country) => (
            <option key={country.code} value={country.code}>
              {country.flag} {country.name}
            </option>
          ))}
        </select>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="field-label mb-1">
          Price range ({displayCurrency})
        </legend>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min"
            aria-label="Minimum price"
            value={filters.minPrice}
            onChange={updateFilter("minPrice")}
            className="field w-1/2"
          />
          <span className="text-slate-400">–</span>
          <input
            type="number"
            min="0"
            placeholder="Max"
            aria-label="Maximum price"
            value={filters.maxPrice}
            onChange={updateFilter("maxPrice")}
            className="field w-1/2"
          />
        </div>
      </fieldset>

      <div className="flex gap-3">
        <label className="flex w-1/2 flex-col gap-1.5">
          <span className="field-label">Beds</span>
          <select
            value={filters.beds}
            onChange={updateFilter("beds")}
            className="field"
          >
            <option value="">Any</option>
            {BED_BATH_OPTIONS.map((count) => (
              <option key={count} value={count}>
                {count}+
              </option>
            ))}
          </select>
        </label>
        <label className="flex w-1/2 flex-col gap-1.5">
          <span className="field-label">Baths</span>
          <select
            value={filters.baths}
            onChange={updateFilter("baths")}
            className="field"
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
        <label className="flex flex-col gap-1.5">
          <span className="field-label">Rent period</span>
          <select
            value={filters.rentPeriod}
            onChange={updateFilter("rentPeriod")}
            className="field"
          >
            {RENT_PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <fieldset className="flex flex-col gap-2 border-t border-slate-100 pt-4">
        <legend className="field-label mb-1">Features</legend>
        {CHECKBOX_FILTERS.map(({ key, label }) => (
          <label
            key={key}
            className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 text-sm text-slate-700 transition hover:bg-slate-50"
          >
            <input
              type="checkbox"
              checked={filters[key] === "true"}
              onChange={updateFilter(key)}
              className="h-4 w-4 rounded border-slate-300 accent-brand-600"
            />
            {label}
          </label>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-2 border-t border-slate-100 pt-4">
        <legend className="field-label mb-1">Near me</legend>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleNearMe}
            disabled={locating}
            className="btn-secondary flex-1 px-3 py-2 text-xs"
          >
            <FaMapMarkerAlt aria-hidden="true" />
            {locating ? "Locating…" : "Use my location"}
          </button>
          {filters.lat && filters.lng && (
            <button
              type="button"
              onClick={handleClearNearMe}
              className="btn-ghost px-2.5 py-2 text-xs"
            >
              <FaTimes aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
        {filters.lat && filters.lng && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            Within
            <select
              value={filters.radiusKm || "50"}
              onChange={updateFilter("radiusKm")}
              className="field w-auto px-2 py-1.5"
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

      <button type="submit" className="btn-primary w-full">
        Apply filters
      </button>
    </form>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-10">
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 text-white shadow-xl shadow-slate-900/10">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-teal-400/20 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(16,185,129,0.18),transparent_45%)]" />
        </div>

        <div className="relative px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-brand-100 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
            Trusted property marketplace
          </span>

          <h1 className="mt-5 max-w-2xl font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            Find a place you&apos;ll{" "}
            <span className="text-brand-400">love</span> to call home.
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Browse rentals and homes for sale, compare prices in your currency,
            and connect with local owners and agents.
          </p>

          <form
            onSubmit={handleHeroSearch}
            className="mt-7 flex max-w-2xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-black/20 sm:flex-row"
          >
            <div className="flex flex-1 items-center gap-2.5 px-3 py-2">
              <FaSearch className="shrink-0 text-slate-400" aria-hidden="true" />
              <input
                type="text"
                value={heroQuery}
                onChange={(event) => setHeroQuery(event.target.value)}
                placeholder="Search by city, area, or property name…"
                aria-label="Search properties"
                className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
            <button type="submit" className="btn-primary px-6">
              Search
              <FaArrowRight className="text-xs" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400">
              Popular:
            </span>
            {POPULAR_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => handlePopularSearch(term)}
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-200 transition hover:border-brand-400/50 hover:bg-brand-500/15 hover:text-white"
              >
                {term}
              </button>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <FaCheckCircle className="text-brand-400" aria-hidden="true" />
              Verified owners &amp; agents
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FaCheckCircle className="text-brand-400" aria-hidden="true" />
              Transparent pricing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FaCheckCircle className="text-brand-400" aria-hidden="true" />
              Local + international listings
            </span>
          </div>
        </div>
      </section>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <aside
          className={`${showFilters ? "block" : "hidden"} lg:sticky lg:top-24 lg:block`}
        >
          {filterForm}
        </aside>

        <section className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {searchTerm ? "Search results" : "Explore properties"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {searchTerm ? (
                  <>
                    Showing matches for{" "}
                    <span className="font-medium text-slate-700">
                      &ldquo;{searchTerm}&rdquo;
                    </span>
                  </>
                ) : (
                  "Hand-picked rentals and homes for sale."
                )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((open) => !open)}
                className="btn-secondary px-3 py-2 text-xs lg:hidden"
              >
                {showFilters ? (
                  <FaTimes aria-hidden="true" />
                ) : (
                  <FaFilter aria-hidden="true" />
                )}
                {showFilters ? "Close filters" : `Filters (${activeFilterCount})`}
              </button>
              <label className="flex items-center gap-2 text-sm text-slate-500">
                <span className="hidden sm:inline">Sort</span>
                <select
                  value={filters.sort}
                  onChange={handleSortChange}
                  className="field w-auto py-2 text-xs"
                  aria-label="Sort listings"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-b border-slate-200 pb-3">
            <p className="text-sm text-slate-500" aria-live="polite">
              {loading
                ? "Finding properties…"
                : `${total} propert${total === 1 ? "y" : "ies"} found`}
            </p>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {loading ? (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  <div className="skeleton aspect-[4/3] rounded-none" />
                  <div className="space-y-3 p-4">
                    <div className="skeleton h-4 w-3/4" />
                    <div className="skeleton h-3 w-1/2" />
                    <div className="skeleton h-5 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-6">
              <h3 className="font-display text-lg font-bold text-red-800">
                Could not load listings
              </h3>
              <p className="mt-1 text-sm text-red-700" role="alert">
                {error}
              </p>
              <p className="mt-3 text-sm text-red-600">
                If the backend is stopped, start it with{" "}
                <code className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-xs">
                  npm run dev
                </code>
                . MongoDB can stay running — the browser only reads through the
                API.
              </p>
            </div>
          ) : listings.length === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                <FaHome className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                No properties match these filters
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Try widening your price range, removing a feature, or searching
                a different city.
              </p>
              <button
                type="button"
                onClick={handleClear}
                className="btn-primary mt-5"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {listings.map((listing) => (
                <ListingCard key={listing._id} listing={listing} />
              ))}
            </div>
          )}

          {!loading && !error && listings.length < total && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setStartIndex((current) => current + LIST_LIMIT)}
                disabled={loadingMore}
                className="btn-secondary px-6"
              >
                {loadingMore ? "Loading more…" : "Load more properties"}
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="mt-14 grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: FaHome,
            title: "Curated listings",
            text: "Every property includes real details, location and pricing.",
          },
          {
            icon: FaBed,
            title: "Compare with ease",
            text: "Filter by beds, baths, features and price in your currency.",
          },
          {
            icon: FaBath,
            title: "Built for everyone",
            text: "Buyers explore, owners list, and agents manage — all in one place.",
          },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="card flex items-start gap-3 p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Icon aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                {title}
              </h3>
              <p className="mt-1 text-sm text-slate-500">{text}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
};
