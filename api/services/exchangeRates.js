import ExchangeRate from "../model/exchangeRate.model.js";
import { DEFAULT_CURRENCY, SUPPORTED_CURRENCIES } from "../utils/listingConstants.js";

const REFRESH_MS = 24 * 60 * 60 * 1000;

const buildProviders = () => {
  const primary = process.env.EXCHANGE_RATE_API_URL?.trim();
  const providers = [];

  if (primary) {
    providers.push({
      name: "configured-exchange-rate-api",
      url: primary,
      parse: (data) => ({
        base: data.base || data.base_code || "USD",
        rates: data.rates || {},
      }),
    });
  }

  providers.push(
    {
      name: "open.er-api.com",
      url: "https://open.er-api.com/v6/latest/USD",
      parse: (data) => ({
        base: data.base_code || "USD",
        rates: data.rates || {},
      }),
    },
    {
      name: "frankfurter.app",
      url: "https://api.frankfurter.app/latest?from=USD",
      parse: (data) => ({ base: data.base || "USD", rates: data.rates || {} }),
    },
  );

  // Deduplicate by URL while preserving order.
  return providers.filter(
    (provider, index, all) =>
      all.findIndex((item) => item.url === provider.url) === index,
  );
};

const PROVIDERS = buildProviders();

let memoryCache = null;
let refreshPromise = null;
let schedulerStarted = false;

const now = () => new Date();

const isFresh = (doc) =>
  doc?.fetchedAt && Date.now() - new Date(doc.fetchedAt).getTime() < REFRESH_MS;

const normalizeRates = (rates) => {
  const normalized = { USD: 1 };

  for (const code of SUPPORTED_CURRENCIES) {
    const value = Number(rates?.[code]);
    if (Number.isFinite(value) && value > 0) {
      normalized[code] = value;
    }
  }

  return normalized;
};

const fetchRates = async () => {
  let lastError = null;

  for (const provider of PROVIDERS) {
    try {
      const res = await fetch(provider.url, {
        headers: { accept: "application/json" },
      });

      if (!res.ok) {
        throw new Error(`${provider.name} responded with ${res.status}`);
      }

      const data = await res.json();
      const parsed = provider.parse(data);
      const rates = normalizeRates(parsed.rates);

      if (Object.keys(rates).length < 2) {
        throw new Error(`${provider.name} returned no usable rates`);
      }

      return {
        base: DEFAULT_CURRENCY,
        rates,
        provider: provider.name,
        fetchedAt: now(),
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error("No exchange-rate provider available");
};

const readStoredRates = async () => {
  const stored = await ExchangeRate.findOne({ base: DEFAULT_CURRENCY }).lean();
  if (stored) memoryCache = stored;
  return stored;
};

export const getExchangeRates = async ({ allowRefresh = true } = {}) => {
  if (isFresh(memoryCache)) return memoryCache;

  const stored = memoryCache || (await readStoredRates());
  if (isFresh(stored)) return stored;

  if (!allowRefresh) {
    return (
      stored || {
        base: DEFAULT_CURRENCY,
        rates: { USD: 1 },
        provider: "fallback",
        fetchedAt: now(),
      }
    );
  }

  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const latest = await fetchRates();
      const saved = await ExchangeRate.findOneAndUpdate(
        { base: DEFAULT_CURRENCY },
        { $set: latest },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ).lean();
      memoryCache = saved;
      return saved;
    } catch (err) {
      const fallback = stored || (await readStoredRates());
      if (fallback) {
        console.warn(
          "[rates] Refresh failed, using cached rates:",
          err.message,
        );
        memoryCache = fallback;
        return fallback;
      }

      console.warn("[rates] Refresh failed, using USD-only fallback:", err.message);
      const emergency = {
        base: DEFAULT_CURRENCY,
        rates: { USD: 1 },
        provider: "fallback",
        fetchedAt: now(),
      };
      memoryCache = emergency;
      return emergency;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

export const convertToUsd = (amount, currency, ratesDoc) => {
  const value = Number(amount);
  const code = String(currency || DEFAULT_CURRENCY).toUpperCase();

  if (!Number.isFinite(value) || value < 0) return undefined;
  if (code === "USD") return value;

  const rate = Number(ratesDoc?.rates?.[code] ?? ratesDoc?.rates?.get?.(code));
  if (!Number.isFinite(rate) || rate <= 0) return undefined;

  return Math.round((value / rate) * 100) / 100;
};

export const startExchangeRateScheduler = () => {
  if (schedulerStarted) return;
  schedulerStarted = true;

  getExchangeRates().catch((err) => {
    console.warn("[rates] Initial refresh failed:", err.message);
  });

  const timer = setInterval(() => {
    getExchangeRates().catch((err) => {
      console.warn("[rates] Scheduled refresh failed:", err.message);
    });
  }, REFRESH_MS);

  // Do not keep the Node process alive just for rate refreshes.
  timer.unref?.();
};
