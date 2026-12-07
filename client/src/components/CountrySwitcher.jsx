import { useEffect, useState } from "react";
import { FaGlobe } from "react-icons/fa";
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
    <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1.5 pl-2 pr-1 text-xs font-medium text-slate-600">
      <FaGlobe className="text-slate-400" aria-hidden="true" />
      <span className="sr-only">Choose country</span>
      <select
        value={selected}
        onChange={handleChange}
        aria-label="Choose country"
        className="max-w-[8.5rem] cursor-pointer bg-transparent pr-1 outline-none"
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
