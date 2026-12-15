import { useEffect, useRef, useState } from "react";
import {
  FaArrowRight,
  FaFilter,
  FaHome,
  FaMapMarkerAlt,
  FaSearch,
  FaTimes,
  FaUserTie,
} from "react-icons/fa";
import { Link, useSearchParams } from "react-router-dom";
import { ListingCard } from "../components/ListingCard.jsx";
import { SaveSearch } from "../components/SaveSearch.jsx";
import { usePreferences } from "../context/preferences-context.js";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import {
  formatArea,
  formatConvertedMoney,
  PROPERTY_KIND_LABELS,
  SUPPORTED_CURRENCIES,
} from "../utils/format.js";
import { getCountries } from "../utils/locationApi.js";
import { getRecentListings } from "../utils/recentListings.js";
import { getSavedSearchPath } from "../utils/savedSearches.js";

const LIST_LIMIT = 12;
const CURATED_LIMIT = 4;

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

const POPULAR_CITIES = [
  "Peshawar",
  "Islamabad",
  "Lahore",
  "Karachi",
  "Dubai",
];

const DEFAULT_FILTERS = {
  type: "all",
  country: "",
  company: "",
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
  company: params.get("company") || "",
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

const SEARCH_TYPES = [
  { value: "all", label: "All homes" },
  { value: "rent", label: "Rent" },
  { value: "sale", label: "Buy" },
];

function appliedFilterChips(filters, countries, companies, currency) {
  const { type, country, company, propertyKind, minPrice, maxPrice, beds, baths, rentPeriod, lat, lng, radiusKm } = filters;
  const chips = [];
  if (type === "rent" || type === "sale") {
    chips.push({ key: "type", label: type === "rent" ? "For rent" : "For sale", clear: { type: "all", rentPeriod: "" } });
  }
  if (propertyKind) chips.push({ key: "propertyKind", label: PROPERTY_KIND_LABELS[propertyKind] || propertyKind });
  if (country) chips.push({ key: "country", label: countries.find(({ code }) => code === country)?.name || country });
  if (company) {
    chips.push({ key: "company", label: companies.find(({ _id, slug }) => company === _id || company === slug)?.name || "Company" });
  }
  if (minPrice || maxPrice) {
    const range = minPrice && maxPrice ? minPrice + "–" + maxPrice : minPrice ? "From " + minPrice : "Up to " + maxPrice;
    chips.push({ key: "budget", label: range + " " + currency, clear: { minPrice: "", maxPrice: "" } });
  }
  if (beds) chips.push({ key: "beds", label: beds + "+ beds" });
  if (baths) chips.push({ key: "baths", label: baths + "+ baths" });
  if (rentPeriod) chips.push({ key: "rentPeriod", label: RENT_PERIOD_OPTIONS.find(({ value }) => value === rentPeriod)?.label || rentPeriod });
  for (const {key, label} of CHECKBOX_FILTERS) {
    if (filters[key] === "true") chips.push({ key, label });
  }
  if (lat && lng) {
    chips.push({ key: "location", label: "Within " + (radiusKm || "50") + " km", clear: { lat: "", lng: "", radiusKm: "" } });
  }
  return chips;
}

const listingLocation = (listing) =>
  [listing.location?.area, listing.location?.city, listing.location?.region]
    .filter(Boolean)
    .join(", ") || listing.address;

function ListingRow({ title, subtitle, listings, moreTo, moreLabel }) {
  if (!listings.length) return null;

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="section-title">{title}</h2>
          {subtitle && (
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          )}
        </div>
        {moreTo && (
          <Link
            to={moreTo}
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 transition hover:gap-1.5 hover:underline"
          >
            {moreLabel || "See all"}
            <FaArrowRight className="text-[10px]" aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {listings.map((listing) => (
          <ListingCard key={listing._id} listing={listing} />
        ))}
      </div>
    </section>
  );
}

function RecentStrip() {
  const { displayCurrency, rates } = usePreferences();
  const [recent] = useState(() => getRecentListings());

  if (!recent.length) return null;

  return (
    <section className="mt-8">
      <h2 className="section-title">Continue where you left off</h2>
      <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
        {recent.map((item) => {
          const price =
            item.offer && item.discountPrice
              ? item.discountPrice
              : item.regularPrice;
          return (
            <Link
              key={item._id}
              to={`/listing/${item._id}`}
              className="card flex w-72 shrink-0 items-center gap-3 p-2.5 transition hover:border-brand-200 hover:shadow-md"
            >
              {item.images?.[0] ? (
                <img
                  src={item.images[0]}
                  alt=""
                  loading="lazy"
                  className="h-16 w-20 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="grid h-16 w-20 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
                  <FaHome aria-hidden="true" />
                </span>
              )}
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-semibold text-slate-900">
                  {item.name}
                </span>
                <span className="mt-0.5 block truncate text-xs text-slate-500">
                  {listingLocation(item)}
                </span>
                <span className="mt-1 block text-sm font-bold text-slate-900">
                  {formatConvertedMoney(
                    price,
                    item.currency || "USD",
                    displayCurrency,
                    rates,
                  )}
                  {item.areaSqm ? (
                    <span className="ml-1.5 text-xs font-medium text-slate-400">
                      {formatArea(item.areaSqm, "sqft")}
                    </span>
                  ) : null}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export const Home = () => {
  const { displayCurrency } = usePreferences();
  const { user } = useUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchTerm = searchParams.get("searchTerm") || "";
  const hasSearch = searchParams.size > 0;
  const appliedFilters = readFilters(searchParams);
  const resultsHeading = useRef(null);
  const savedPriceCurrency = searchParams.get("priceCurrency");
  const priceCurrency = SUPPORTED_CURRENCIES.includes(savedPriceCurrency)
    ? savedPriceCurrency
    : displayCurrency;
  const savedSearchPath = getSavedSearchPath(searchParams, priceCurrency);

  const filtersKey = [
    searchTerm,
    searchParams.get("type") || "all",
    searchParams.get("country") || "",
    searchParams.get("company") || "",
    searchParams.get("offer") || "",
    searchParams.get("furnished") || "",
    searchParams.get("parking") || "",
    searchParams.get("minPrice") || "",
    searchParams.get("maxPrice") || "",
    searchParams.get("minPrice") || searchParams.get("maxPrice") ? priceCurrency : "",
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
  const [retryCount, setRetryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [countries, setCountries] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [locating, setLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [priceError, setPriceError] = useState("");
  const [curated, setCurated] = useState({
    featured: [],
    rent: [],
    sale: [],
  });

  const [uiState, setUiState] = useState(() => {
    const nextFilters = readFilters(searchParams);
    return {
      key: filtersKey,
      filters: nextFilters,
      heroQuery: searchTerm,
      heroMode: SEARCH_TYPES.some(({ value }) => value === nextFilters.type) ? nextFilters.type : "all",
    };
  });

  // Reset the filter panel, hero and pagination when the URL changes, derived
  // during render instead of inside an effect.
  if (uiState.key !== filtersKey) {
    const nextFilters = readFilters(searchParams);
    setUiState({
      key: filtersKey,
      filters: nextFilters,
      heroQuery: searchTerm,
      heroMode: SEARCH_TYPES.some(({ value }) => value === nextFilters.type) ? nextFilters.type : "all",
    });
    setStartIndex(0);
    setPriceError("");
  }

  const filters = uiState.filters;
  const heroQuery = uiState.heroQuery;
  const heroMode = uiState.heroMode;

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

  const setHeroMode = (mode) =>
    setUiState((current) => ({ ...current, heroMode: mode }));

  useEffect(() => {
    getCountries()
      .then(setCountries)
      .catch(() => {
        // Country filter stays usable as a plain select fallback.
      });

    fetch("/api/company")
      .then((res) => (res.ok ? res.json() : { companies: [] }))
      .then((data) => setCompanies(data.companies || []))
      .catch(() => {
        // The company filter simply stays empty if agencies cannot load.
      });
  }, []);

  useEffect(() => {
    if (hasSearch) return;
    const controller = new AbortController();

    const loadCurated = async () => {
      const endpoints = {
        featured: `/api/listing/get?featured=true&limit=${CURATED_LIMIT}&sort=createdAt_desc`,
        rent: `/api/listing/get?type=rent&limit=${CURATED_LIMIT}&sort=createdAt_desc`,
        sale: `/api/listing/get?type=sale&limit=${CURATED_LIMIT}&sort=createdAt_desc`,
      };

      const entries = await Promise.all(
        Object.entries(endpoints).map(async ([key, url]) => {
          try {
            const res = await fetch(url, { signal: controller.signal });
            if (!res.ok) return [key, []];
            const data = await res.json();
            return [key, data.listings || []];
          } catch {
            return [key, []];
          }
        }),
      );

      if (!controller.signal.aborted) {
        setCurated(Object.fromEntries(entries));
      }
    };

    loadCurated();
    return () => controller.abort();
  }, [hasSearch]);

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

        // A saved budget keeps its currency when the display preference changes.
        if (params.get("minPrice") || params.get("maxPrice")) {
          params.set("priceCurrency", priceCurrency);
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
  }, [filtersKey, startIndex, searchParams, priceCurrency, retryCount]);

  const updateFilter = (key) => (event) => {
    const value =
      event.target.type === "checkbox"
        ? event.target.checked
          ? "true"
          : ""
        : event.target.value;

    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(key === "type" && value !== "rent" ? { rentPeriod: "" } : {}),
    }));
    if (key === "minPrice" || key === "maxPrice") setPriceError("");
  };

  const focusResults = () => {
    requestAnimationFrame(() => {
      resultsHeading.current?.focus({ preventScroll: true });
      resultsHeading.current?.scrollIntoView({ block: "start" });
    });
  };

  const applyFilters = (nextFilters, term = searchTerm) => {
    const params = new URLSearchParams();
    if (term) params.set("searchTerm", term);

    for (const [key, value] of Object.entries(nextFilters)) {
      if (!value || value === DEFAULT_FILTERS[key]) continue;
      params.set(key, value);
    }

    if (params.has("minPrice") || params.has("maxPrice")) {
      params.set("priceCurrency", priceCurrency);
    }

    setSearchParams(params.size ? params : { sort: DEFAULT_FILTERS.sort });
  };

  const handleApply = (event) => {
    event.preventDefault();
    if (filters.minPrice && filters.maxPrice && Number(filters.minPrice) > Number(filters.maxPrice)) {
      setPriceError("Maximum price must be at least the minimum price.");
      return;
    }

    applyFilters(filters);
    setShowFilters(false);
    focusResults();
  };

  const handleClear = () => {
    const params = new URLSearchParams();
    if (searchTerm) params.set("searchTerm", searchTerm);
    setSearchParams(params.size ? params : { sort: DEFAULT_FILTERS.sort });
    setFilters(DEFAULT_FILTERS);
    setLocationStatus("");
    setPriceError("");
    setShowFilters(false);
    focusResults();
  };

  const searchHomes = (term) => {
    const next = { ...appliedFilters, type: heroMode };
    if (heroMode !== "rent") next.rentPeriod = "";
    applyFilters(next, term);
    focusResults();
  };

  const handleHeroSearch = (event) => {
    event.preventDefault();
    searchHomes(heroQuery.trim());
  };

  const handleSortChange = (event) => {
    applyFilters({ ...appliedFilters, sort: event.target.value });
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

  const filterChips = appliedFilterChips(appliedFilters, countries, companies, priceCurrency);
  const activeFilterCount = filterChips.length;
  const initialError = error && startIndex === 0;
  const clearSearchTerm = () => {
    applyFilters(appliedFilters, "");
    focusResults();
  };
  const removeFilter = (chip) => {
    if (chip.key === "location") setLocationStatus("");
    applyFilters({ ...appliedFilters, ...(chip.clear || { [chip.key]: "" }) });
    focusResults();
  };

  const canList = ["owner", "agent", "company", "admin"].includes(user?.role);
  const actionCards = [
    {
      icon: FaSearch,
      title: "Browse all homes",
      text: "Explore rentals and properties for sale.",
      to: "/?sort=createdAt_desc",
    },
    {
      icon: FaHome,
      title: "List a property",
      text: "Publish a rental in a few steps.",
      to: user ? (canList ? "/create-listing" : "/dashboard") : "/sign-up?role=owner",
    },
    {
      icon: FaUserTie,
      title: "Agent or company",
      text: "Manage leads, teams and listings.",
      to: user ? "/company" : "/sign-up?role=agent",
    },
  ];

  const filterForm = (
    <form onSubmit={handleApply} className="card flex flex-col gap-5 p-5 lg:max-h-[clamp(18rem,calc(100dvh-17rem),36rem)] lg:gap-0 lg:p-0" aria-labelledby="search-filters-heading">
      <div className="flex items-center justify-between lg:shrink-0 lg:border-b lg:border-slate-200 lg:p-4">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-700">
            <FaFilter aria-hidden="true" />
          </span>
          <h2 id="search-filters-heading" className="font-display text-base font-bold text-slate-900">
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

      <div className="flex flex-col gap-5 lg:min-h-0 lg:overflow-y-auto lg:p-4">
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

        {companies.length > 0 && (
          <label className="flex flex-col gap-1.5">
            <span className="field-label">Company</span>
            <select
              value={filters.company}
              onChange={updateFilter("company")}
              className="field"
            >
              <option value="">Any company</option>
              {companies.map((company) => (
                <option key={company._id} value={company.slug || company._id}>
                  {company.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <fieldset className="flex flex-col gap-2">
          <legend className="field-label mb-1">
            Price range ({priceCurrency})
          </legend>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              placeholder="Min"
              aria-label="Minimum price"
              aria-invalid={Boolean(priceError)}
              aria-describedby={priceError ? "search-budget-error" : undefined}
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
              aria-invalid={Boolean(priceError)}
              aria-describedby={priceError ? "search-budget-error" : undefined}
              value={filters.maxPrice}
              onChange={updateFilter("maxPrice")}
              className="field w-1/2"
            />
          </div>
          {priceError && <p id="search-budget-error" role="alert" className="text-sm text-red-700">{priceError}</p>}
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
      </div>

      <div className="lg:shrink-0 lg:border-t lg:border-slate-200 lg:p-3">
        <button type="submit" className="btn-primary w-full">Apply filters</button>
      </div>
    </form>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-7">
      <section className={`relative overflow-hidden rounded-3xl bg-slate-950 text-white ${hasSearch ? "" : "shadow-xl shadow-slate-900/10"}`}>
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -left-24 -top-24 h-64 w-64 rounded-full bg-brand-500/30 blur-3xl" />
          <div className="absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(16,185,129,0.18),transparent_45%)]" />
        </div>

        <div className={`relative ${hasSearch ? "p-4 sm:px-6" : "px-5 py-7 sm:px-9 sm:py-10 lg:px-12"}`}>
          {hasSearch ? (
            <h1 className="font-display text-lg font-bold sm:text-xl">Property search</h1>
          ) : (
            <>
              <h1 className="max-w-3xl font-display text-3xl font-extrabold leading-[1.12] tracking-tight sm:text-5xl">
                Find your next home
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
                Search rentals and homes for sale by city, area, or property name.
              </p>
            </>
          )}

          <form
            onSubmit={handleHeroSearch}
            role="search"
            aria-label="Property search"
            className="mt-4 flex flex-wrap gap-2 rounded-2xl bg-white p-2 shadow-lg shadow-black/10 md:flex-nowrap md:items-center"
          >
            <div
              role="group"
              aria-label="Property listing type"
              className="flex w-full shrink-0 rounded-xl bg-slate-100 p-1 md:w-auto"
            >
              {SEARCH_TYPES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setHeroMode(option.value)}
                  aria-pressed={heroMode === option.value}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition md:flex-none ${
                    heroMode === option.value
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 focus-within:bg-slate-50 focus-within:ring-2 focus-within:ring-brand-500">
              <FaSearch className="shrink-0 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={heroQuery}
                onChange={(event) => setHeroQuery(event.target.value)}
                placeholder="City, area, or property name"
                aria-label="Search properties"
                className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
            <button type="submit" className="btn-primary shrink-0 px-3 sm:px-6">
              Search
              <FaArrowRight className="text-xs" aria-hidden="true" />
            </button>
          </form>

          {!hasSearch && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-slate-300">Popular cities</span>
              {POPULAR_CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => searchHomes(city)}
                  className="rounded-full border border-white/20 px-3 py-1.5 text-sm text-slate-100 transition hover:border-brand-400 hover:bg-brand-500/15"
                >
                  {city}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {!hasSearch && (
        <>
          <RecentStrip />

          <ListingRow
            title="Featured homes"
            subtitle="A closer look at places worth seeing first."
            listings={curated.featured}
            moreTo="/?sort=createdAt_desc"
            moreLabel="Browse all"
          />
          <ListingRow
            title="Latest rentals"
            subtitle="New places to rent, freshest first."
            listings={curated.rent}
            moreTo="/?type=rent"
            moreLabel="See all rentals"
          />
          <ListingRow
            title="Latest for sale"
            subtitle="New homes for sale, freshest first."
            listings={curated.sale}
            moreTo="/?type=sale"
            moreLabel="See all sales"
          />
        </>
      )}

      <div className={`grid grid-cols-1 gap-x-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:items-start ${hasSearch ? "mt-6" : "mt-10"}`}>
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2
                ref={resultsHeading}
                tabIndex={-1}
                className="scroll-mt-24 break-words font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
              >
                {searchTerm ? "Search results" : appliedFilters.type === "rent" ? "Homes for rent" : appliedFilters.type === "sale" ? "Homes for sale" : "Browse all homes"}
              </h2>
              <p className="mt-1 text-sm text-slate-600" aria-live="polite">
                {loading ? "Finding homes…" : initialError ? "" : `${total} home${total === 1 ? "" : "s"} found`}
              </p>
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-2">
              <button
                type="button"
                aria-expanded={showFilters}
                aria-controls="search-filters"
                onClick={() => setShowFilters((open) => !open)}
                className="btn-secondary lg:hidden"
              >
                {showFilters ? <FaTimes aria-hidden="true" /> : <FaFilter aria-hidden="true" />}
                {showFilters ? "Close filters" : activeFilterCount ? `Filters (${activeFilterCount})` : "Filters"}
              </button>
              <label className="flex min-w-0 items-center gap-2 text-sm text-slate-600">
                <span className="sr-only sm:not-sr-only">Sort</span>
                <select
                  value={appliedFilters.sort}
                  onChange={handleSortChange}
                  className="field w-auto max-w-full"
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

          {(searchTerm || activeFilterCount > 0) && (
            <ul aria-label="Applied property filters" className="mt-3 flex flex-wrap items-center gap-2">
              {searchTerm && (
                <li className="min-w-0 max-w-full">
                  <button
                    type="button"
                    onClick={clearSearchTerm}
                    aria-label="Remove search term"
                    className="chip max-w-full py-2 hover:border-brand-500"
                  >
                    <span className="truncate">{searchTerm}</span>
                    <FaTimes className="shrink-0" aria-hidden="true" />
                  </button>
                </li>
              )}
              {filterChips.map((chip) => (
                <li key={chip.key} className="min-w-0 max-w-full">
                  <button
                    type="button"
                    onClick={() => removeFilter(chip)}
                    aria-label={`Remove filter: ${chip.label}`}
                    className="chip max-w-full py-2 hover:border-brand-500"
                  >
                    <span className="truncate">{chip.label}</span>
                    <FaTimes className="shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
              {activeFilterCount > 0 && (
                <li>
                  <button type="button" onClick={handleClear} className="btn-ghost text-brand-700">
                    Clear filters
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>

        <aside
          id="search-filters"
          className={`${showFilters ? "mt-4 block" : "hidden"} lg:sticky lg:top-24 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:block`}
        >
          {filterForm}
        </aside>

        <section className="min-w-0 lg:col-start-2 lg:row-start-2">
          <SaveSearch key={savedSearchPath} searchPath={savedSearchPath} />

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
          ) : initialError ? (
            <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-6">
              <h3 className="font-display text-lg font-bold text-red-800">
                Could not load homes
              </h3>
              <p className="mt-1 text-sm text-red-700" role="alert">
                {error}
              </p>
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
                className="btn-secondary mt-4"
              >
                Try again
              </button>
            </div>
          ) : listings.length === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                <FaHome className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
                No homes match these filters
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Try widening your price range, removing a feature, or searching
                a different city.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {activeFilterCount > 0 && (
                  <button type="button" onClick={handleClear} className="btn-secondary">Clear filters</button>
                )}
                {searchTerm && (
                  <button
                    type="button"
                    onClick={clearSearchTerm}
                    className="btn-primary"
                  >
                    Clear search term
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {listings.map((listing) => (
                <ListingCard key={listing._id} listing={listing} />
              ))}
            </div>
          )}

          {error && !initialError && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3">
              <p role="alert" className="text-sm text-red-800">Could not load more homes.</p>
              <button type="button" onClick={() => setRetryCount((count) => count + 1)} className="btn-secondary">
                Try again
              </button>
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
                {loadingMore ? "Loading more…" : "Load more homes"}
              </button>
            </div>
          )}
        </section>
      </div>

      {!hasSearch && (
        <section className="mt-6">
          <h2 className="section-title">More ways to use Aashiana</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {actionCards.map(({ icon: Icon, title, text, to }) => (
              <Link
                key={title}
                to={to}
                className="card group flex items-start gap-3 p-4 transition hover:border-brand-200 hover:shadow-md"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-slate-900">
                    {title}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
                    {text}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
