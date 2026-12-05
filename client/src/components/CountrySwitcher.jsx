import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  getCountries,
  savePreferredCountry,
} from "../utils/locationApi.js";

export const CountrySwitcher = () => {
  const [countries, setCountries] = useState([]);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const selected = searchParams.get("country") || "";

  useEffect(() => {
    let active = true;

    getCountries()
      .then((data) => {
        if (active) setCountries(data);
      })
      .catch(() => {
        // The switcher is optional; keep the header usable if it fails.
      });

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (event) => {
    const code = event.target.value;
    savePreferredCountry(code);

    const params = new URLSearchParams(
      location.pathname === "/" ? searchParams : undefined,
    );

    if (code) params.set("country", code);
    else params.delete("country");

    navigate({ pathname: "/", search: params.toString() });
  };

  return (
    <label className="flex items-center gap-1 text-sm text-slate-700">
      <span className="sr-only">Choose country</span>
      <select
        value={selected}
        onChange={handleChange}
        aria-label="Choose country"
        className="bg-slate-100 border border-slate-300 rounded-lg p-1.5 max-w-[9rem]"
      >
        <option value="">Global</option>
        {countries.map((country) => (
          <option key={country.code} value={country.code}>
            {country.flag} {country.name}
          </option>
        ))}
      </select>
    </label>
  );
};
