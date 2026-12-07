import Listing from "../model/listing.model.js";

const VALID_STATUSES = [
  "draft",
  "pending",
  "active",
  "sold",
  "rented",
  "archived",
];

/**
 * Existing listings predate the lifecycle field. Anything missing or invalid
 * becomes "active" so the public feed keeps working after the upgrade.
 */
export const applyListingStatusDefaults = async () => {
  const result = await Listing.updateMany(
    { listingStatus: { $nin: VALID_STATUSES } },
    { $set: { listingStatus: "active" } },
  );

  const [phoneReveals, favoriteCount] = await Promise.all([
    Listing.updateMany(
      { phoneReveals: { $exists: false } },
      { $set: { phoneReveals: 0 } },
    ),
    Listing.updateMany(
      { favoriteCount: { $exists: false } },
      { $set: { favoriteCount: 0 } },
    ),
  ]);

  const counters = {
    modifiedCount: phoneReveals.modifiedCount + favoriteCount.modifiedCount,
  };

  if (result.modifiedCount || counters.modifiedCount) {
    console.log(
      `Listing lifecycle defaults complete: ${result.modifiedCount} statuses, ${counters.modifiedCount} counters updated`,
    );
  }
};
