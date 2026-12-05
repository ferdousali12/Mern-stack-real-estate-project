import Listing from "../model/listing.model.js";
import { DEFAULT_CURRENCY } from "../utils/listingConstants.js";
import { convertToUsd, getExchangeRates } from "../services/exchangeRates.js";

const compute = (amount, currency, ratesDoc) => {
  const usd = convertToUsd(amount, currency, ratesDoc);
  return usd === undefined ? null : usd;
};

export const applyListingPhase3Defaults = async () => {
  let ratesDoc;
  try {
    ratesDoc = await getExchangeRates({ allowRefresh: false });
  } catch {
    ratesDoc = { base: DEFAULT_CURRENCY, rates: { USD: 1 } };
  }

  const result = await Listing.updateMany(
    {},
    [
      {
        $set: {
          currency: {
            $toUpper: { $ifNull: ["$currency", DEFAULT_CURRENCY] },
          },
          propertyKind: { $ifNull: ["$propertyKind", "house"] },
          listingStatus: { $ifNull: ["$listingStatus", "active"] },
          furnishing: { $ifNull: ["$furnishing", "unfurnished"] },
          amenities: { $ifNull: ["$amenities", []] },
          rentPeriod: {
            $cond: [
              { $and: [{ $eq: ["$type", "rent"] }, { $not: ["$rentPeriod"] }] },
              "month",
              "$rentPeriod",
            ],
          },
        },
      },
    ],
    { updatePipeline: true },
  );

  // Backfill priceUsd in batches so currency conversion can use the cached rates.
  let backfilled = 0;
  const cursor = Listing.find({
    $or: [{ priceUsd: { $exists: false } }, { priceUsd: null }],
  })
    .select({ regularPrice: 1, currency: 1 })
    .cursor();

  for await (const listing of cursor) {
    const priceUsd = compute(
      listing.regularPrice,
      listing.currency || DEFAULT_CURRENCY,
      ratesDoc,
    );

    if (priceUsd === null) continue;

    await Listing.updateOne({ _id: listing._id }, { $set: { priceUsd } });
    backfilled += 1;
  }

  console.log(
    `[migration] Listing phase-3 defaults: ${result.modifiedCount} updated, ${backfilled} priceUsd backfilled`,
  );
};
