import { getExchangeRates } from "../services/exchangeRates.js";

export const getRates = async (req, res, next) => {
  try {
    const doc = await getExchangeRates();

    res.status(200).json({
      base: doc.base || "USD",
      rates: doc.rates || { USD: 1 },
      provider: doc.provider || "",
      fetchedAt: doc.fetchedAt,
    });
  } catch (err) {
    next(err);
  }
};
