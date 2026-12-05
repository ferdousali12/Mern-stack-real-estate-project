import { usePreferences } from "../context/preferences-context.js";

export const CurrencySwitcher = () => {
  const { displayCurrency, setDisplayCurrency, currencies } = usePreferences();

  return (
    <label className="flex items-center gap-1 text-sm text-slate-700">
      <span className="sr-only">Display currency</span>
      <select
        value={displayCurrency}
        onChange={(event) => setDisplayCurrency(event.target.value)}
        aria-label="Display currency"
        className="bg-slate-100 border border-slate-300 rounded-lg p-1.5"
      >
        {currencies.map((currency) => (
          <option key={currency} value={currency}>
            {currency}
          </option>
        ))}
      </select>
    </label>
  );
};
