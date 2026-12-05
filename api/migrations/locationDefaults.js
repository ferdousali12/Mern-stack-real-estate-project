import Listing from "../model/listing.model.js";

// Repeatable startup migration for listings created before the structured
// location model existed. Existing location values are never overwritten.
export const applyLocationDefaults = async () => {
  const result = await Listing.updateMany(
    {},
    [
      {
        $set: {
          "location.country": { $ifNull: ["$location.country", "PK"] },
          "location.region": {
            $ifNull: ["$location.region", "Khyber Pakhtunkhwa"],
          },
          "location.city": { $ifNull: ["$location.city", "Peshawar"] },
          "location.street": {
            $ifNull: ["$location.street", "$address"],
          },
        },
      },
    ],
    { updatePipeline: true },
  );

  console.log(
    `[migration] Location defaults complete: ${result.modifiedCount} listings updated`,
  );
};
