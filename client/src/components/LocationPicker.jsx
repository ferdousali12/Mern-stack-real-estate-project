import { useEffect, useMemo, useRef, useState } from "react";
import { FaMapMarkerAlt, FaSearch } from "react-icons/fa";
import { friendlyErrorMessage } from "../utils/errors.js";
import { searchAddress } from "../utils/geocoding.js";
import {
  detectCountryFromBrowser,
  getCities,
  getCountries,
  getPreferredCountry,
  getRegions,
} from "../utils/locationApi.js";
import { LocationMap } from "./LocationMap.jsx";

const EMPTY_LOCATION = {
  country: "",
  region: "",
  city: "",
  area: "",
  street: "",
  postalCode: "",
  coordinates: undefined,
};

const normalize = (value) => (typeof value === "string" ? value.trim() : "");
const sameText = (a, b) =>
  normalize(a).toLowerCase() === normalize(b).toLowerCase();

const EMPTY_LIST = [];

const fieldClass = (hasError) =>
  `field ${hasError ? "field-error" : ""}`;

const hasCoordinates = (coordinates) =>
  Number.isFinite(Number(coordinates?.lat)) &&
  Number.isFinite(Number(coordinates?.lng));

export const LocationPicker = ({ value, onChange, errors = {}, children }) => {
  const location = value || EMPTY_LOCATION;

  const [countries, setCountries] = useState([]);
  const [regions, setRegions] = useState([]);
  const [regionsCountry, setRegionsCountry] = useState("");
  const [cities, setCities] = useState([]);
  const [citiesRegionId, setCitiesRegionId] = useState("");
  const [loadingRegions, setLoadingRegions] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [countriesError, setCountriesError] = useState(null);
  const [regionsError, setRegionsError] = useState(null);
  const [citiesError, setCitiesError] = useState(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState(null);

  const skipNextSearch = useRef(false);

  const update = (patch) => onChange({ ...location, ...patch });

  useEffect(() => {
    let active = true;

    getCountries()
      .then((data) => {
        if (active) setCountries(data);
      })
      .catch((err) => {
        if (active) {
          setCountriesError(
            friendlyErrorMessage(err, "Could not load countries."),
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Default to the visitor's country when creating a brand-new location.
  useEffect(() => {
    if (location.country || countries.length === 0) return;

    const preferred = getPreferredCountry() || detectCountryFromBrowser();

    if (preferred && countries.some((country) => country.code === preferred)) {
      onChange({ ...location, country: preferred });
    }
  }, [countries, location, onChange]);

  useEffect(() => {
    if (!location.country) return undefined;

    let active = true;

    const load = async () => {
      setLoadingRegions(true);
      setRegionsError(null);

      try {
        const data = await getRegions(location.country);
        if (active) {
          setRegions(data);
          setRegionsCountry(location.country);
        }
      } catch (err) {
        if (active) {
          setRegionsError(friendlyErrorMessage(err, "Could not load regions."));
        }
      } finally {
        if (active) setLoadingRegions(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [location.country]);

  const visibleRegions =
    regionsCountry === location.country ? regions : EMPTY_LIST;

  const selectedRegion = useMemo(
    () => visibleRegions.find((region) => sameText(region.name, location.region)),
    [visibleRegions, location.region],
  );

  useEffect(() => {
    if (!selectedRegion) return undefined;

    let active = true;

    const load = async () => {
      setLoadingCities(true);
      setCitiesError(null);

      try {
        const data = await getCities(selectedRegion.id);
        if (active) {
          setCities(data);
          setCitiesRegionId(selectedRegion.id);
        }
      } catch (err) {
        if (active) {
          setCitiesError(friendlyErrorMessage(err, "Could not load cities."));
        }
      } finally {
        if (active) setLoadingCities(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [selectedRegion]);

  const visibleCities =
    selectedRegion && citiesRegionId === selectedRegion.id
      ? cities
      : EMPTY_LIST;

  useEffect(() => {
    const trimmed = query.trim();

    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return undefined;
    }

    if (trimmed.length < 3) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);

      try {
        const data = await searchAddress(trimmed, {
          countryCode: location.country || undefined,
          signal: controller.signal,
        });
        setResults(data);
        setSearchOpen(true);
      } catch (err) {
        if (err.name !== "AbortError") {
          setSearchError(
            friendlyErrorMessage(err, "Could not search addresses."),
          );
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, location.country]);

  const handleQueryChange = (event) => {
    const next = event.target.value;
    setQuery(next);

    if (next.trim().length < 3) {
      setResults([]);
      setSearching(false);
      setSearchError(null);
    }
  };

  const applySearchResult = (result) => {
    skipNextSearch.current = true;
    setQuery(result.label);
    setResults([]);
    setSearchOpen(false);
    setLocationMessage(null);

    update({
      country: result.countryCode || location.country,
      region: result.region || "",
      city: result.city || "",
      area: result.area || "",
      street: result.street || "",
      postalCode: result.postalCode || "",
      coordinates: { lat: result.lat, lng: result.lng },
    });
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage("Geolocation is not supported by this browser.");
      return;
    }

    setLocating(true);
    setLocationMessage(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        update({
          coordinates: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
        });
        setLocating(false);
      },
      () => {
        setLocating(false);
        setLocationMessage(
          "Could not access your location. Check browser permissions.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleClearPin = () => {
    update({ coordinates: undefined });
  };

  const selectedCountry = countries.find(
    (country) => country.code === location.country,
  );

  return (
    <section aria-labelledby="listing-location-title" className="card flex flex-col gap-5 p-4 sm:p-6">
      <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <FaMapMarkerAlt aria-hidden="true" />
        </span>
        <div>
          <h2 id="listing-location-title" className="listing-form-section-title">
            Location
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Pick a country and region, then search the address or drop a pin.
          </p>
        </div>
      </div>

      {children}

      <label className="flex flex-col gap-1.5 text-sm text-slate-700">
        <span className="field-label">Search the address</span>
        <div className="relative">
          <FaSearch
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            placeholder="Start typing a street, city, or area..."
            className="field pl-10"
            onChange={handleQueryChange}
            onFocus={() => setSearchOpen(results.length > 0)}
            onBlur={() => {
              // Let a click on a result register before closing the menu.
              setTimeout(() => setSearchOpen(false), 150);
            }}
            aria-label="Search the address"
            autoComplete="off"
          />
          {searching && (
            <span className="absolute right-2 top-2.5 text-xs text-slate-500">
              Searching...
            </span>
          )}
          {searchOpen && results.length > 0 && (
            <ul className="absolute z-20 mt-1 w-full bg-white border rounded-lg shadow-lg max-h-64 overflow-auto">
              {results.map((result) => (
                <li key={`${result.lat},${result.lng},${result.label}`}>
                  <button
                    type="button"
                    onClick={() => applySearchResult(result)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100"
                  >
                    {result.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {searchError && (
          <p className="text-xs text-red-600" role="alert">
            {searchError}
          </p>
        )}
      </label>

      <div className="grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          Country
          <select
            value={location.country || ""}
            onChange={(event) =>
              update({ country: event.target.value, region: "", city: "" })
            }
            className={fieldClass(errors.country)}
            aria-invalid={Boolean(errors.country)}
            aria-describedby={errors.country ? "listing-country-error" : undefined}
          >
            <option value="">Select a country</option>
            {countries.map((country) => (
              <option key={country.code} value={country.code}>
                {country.flag} {country.name}
              </option>
            ))}
          </select>
          {errors.country && (
            <span id="listing-country-error" className="text-xs text-red-600" role="alert">
              {errors.country}
            </span>
          )}
          {countriesError && (
            <span className="text-xs text-red-600" role="alert">
              {countriesError}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1">
          Region / state
          <select
            value={location.region || ""}
            onChange={(event) =>
              update({ region: event.target.value, city: "" })
            }
            className={fieldClass()}
            disabled={!location.country || loadingRegions}
          >
            <option value="">
              {loadingRegions ? "Loading..." : "Select a region"}
            </option>
            {visibleRegions.map((region) => (
              <option key={region.id} value={region.name}>
                {region.name}
              </option>
            ))}
          </select>
          {regionsError && (
            <span className="text-xs text-red-600" role="alert">
              {regionsError}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1">
          City
          <select
            value={location.city || ""}
            onChange={(event) => update({ city: event.target.value })}
            className={fieldClass()}
            disabled={!selectedRegion || loadingCities}
          >
            <option value="">
              {loadingCities ? "Loading..." : "Select a city"}
            </option>
            {visibleCities.map((city) => (
              <option key={city.id} value={city.name}>
                {city.name}
              </option>
            ))}
          </select>
          {citiesError && (
            <span className="text-xs text-red-600" role="alert">
              {citiesError}
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1.5">
          Area / neighbourhood
          <input
            type="text"
            value={location.area || ""}
            onChange={(event) => update({ area: event.target.value })}
            placeholder="e.g. DHA Phase 5"
            className="field"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          Street
          <input
            type="text"
            value={location.street || ""}
            onChange={(event) => update({ street: event.target.value })}
            placeholder="Street address"
            className="field"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          Postal code
          <input
            type="text"
            value={location.postalCode || ""}
            onChange={(event) => update({ postalCode: event.target.value })}
            placeholder="Postal code"
            className="field"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="btn-secondary px-3 py-2 text-xs"
        >
          {locating ? "Locating..." : "Use my current location"}
        </button>
        {hasCoordinates(location.coordinates) && (
          <>
            <span className="text-xs text-slate-600">
              Pin: {Number(location.coordinates.lat).toFixed(5)},{" "}
              {Number(location.coordinates.lng).toFixed(5)}
            </span>
            <button
              type="button"
              onClick={handleClearPin}
              className="text-xs text-red-600 hover:underline"
            >
              Remove pin
            </button>
          </>
        )}
      </div>
      {locationMessage && (
        <p className="text-xs text-slate-600" role="status">
          {locationMessage}
        </p>
      )}

      <LocationMap
        coordinates={location.coordinates}
        onPick={(lat, lng) => update({ coordinates: { lat, lng } })}
      />
      <p className="text-xs text-slate-500">
        Click the map to drop or move the pin.
        {selectedCountry ? ` Country: ${selectedCountry.name}.` : ""}
      </p>
    </section>
  );
};
