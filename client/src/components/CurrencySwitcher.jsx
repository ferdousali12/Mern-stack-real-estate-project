import { FaMoneyBillWave } from "react-icons/fa";
import { usePreferences } from "../context/preferences-context.js";

export const CurrencySwitcher = () => {
  const { displayCurrency, setDisplayCurrency, currencies } = usePreferences();

  return (
    <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1.5 pl-2 pr-1 text-xs font-medium text-slate-600">
      <FaMoneyBillWave className="text-slate-400" aria-hidden="true" />
      <span className="sr-only">Display currency</span>
      <select
        value={displayCurrency}
        onChange={(event) => setDisplayCurrency(event.target.value)}
        aria-label="Display currency"
        className="cursor-pointer bg-transparent pr-1 outline-none"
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
