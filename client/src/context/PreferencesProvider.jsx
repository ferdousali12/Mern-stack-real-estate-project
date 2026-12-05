import { useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "./user-context.js";
import { PreferencesContext } from "./preferences-context.js";
import {
  getPreferredCurrency,
  savePreferredCurrency,
  SUPPORTED_CURRENCIES,
} from "../utils/format.js";

const DEFAULT_RATES = { USD: 1 };

export function PreferencesProvider({ children }) {
  const { user } = useUser();
  const [displayCurrency, setDisplayCurrencyState] = useState(() => {
    return getPreferredCurrency();
  });
  const [rates, setRates] = useState(DEFAULT_RATES);
  const [ratesMeta, setRatesMeta] = useState(null);

  // When a signed-in user has a saved preference, use it.
  useEffect(() => {
    const preferred = user?.preferredCurrency;
    if (preferred && SUPPORTED_CURRENCIES.includes(preferred)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from server profile
      setDisplayCurrencyState(preferred);
      savePreferredCurrency(preferred);
    }
  }, [user?.preferredCurrency]);

  useEffect(() => {
    let active = true;

    const loadRates = async () => {
      try {
        const res = await fetch("/api/rates");
        const data = await res.json();
        if (!res.ok) return;
        if (active && data?.rates) {
          setRates(data.rates);
          setRatesMeta({
            base: data.base,
            fetchedAt: data.fetchedAt,
            provider: data.provider,
          });
        }
      } catch {
        // Keep the USD fallback; prices still render in their original currency.
      }
    };

    loadRates();

    return () => {
      active = false;
    };
  }, []);

  const setDisplayCurrency = useCallback((currency) => {
    const next = String(currency || "USD").toUpperCase();
    if (!SUPPORTED_CURRENCIES.includes(next)) return;
    setDisplayCurrencyState(next);
    savePreferredCurrency(next);
  }, []);

  const value = useMemo(
    () => ({
      displayCurrency,
      setDisplayCurrency,
      rates,
      ratesMeta,
      currencies: SUPPORTED_CURRENCIES,
    }),
    [displayCurrency, setDisplayCurrency, rates, ratesMeta],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}
