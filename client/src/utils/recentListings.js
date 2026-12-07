const RECENT_KEY = "aashiana.recentListings";
const LEGACY_RECENT_KEY = "ferdous.recentListings";
const MAX_ITEMS = 6;

/** Recently viewed listings, newest first. Never throws (private mode, etc.). */
export const getRecentListings = () => {
  if (typeof window === "undefined") return [];

  try {
    const raw =
      window.localStorage.getItem(RECENT_KEY) ||
      window.localStorage.getItem(LEGACY_RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => item && item._id)
      : [];
  } catch {
    return [];
  }
};

/** Store a trimmed snapshot so the home strip needs no extra API calls. */
export const saveRecentListing = (listing) => {
  if (typeof window === "undefined" || !listing?._id) return;

  try {
    const entry = {
      _id: listing._id,
      name: listing.name,
      images: Array.isArray(listing.images) ? listing.images.slice(0, 1) : [],
      regularPrice: listing.regularPrice,
      discountPrice: listing.discountPrice,
      offer: Boolean(listing.offer),
      currency: listing.currency,
      type: listing.type,
      rentPeriod: listing.rentPeriod,
      areaSqm: listing.areaSqm,
      location: listing.location,
    };

    const next = [
      entry,
      ...getRecentListings().filter((item) => item._id !== listing._id),
    ].slice(0, MAX_ITEMS);

    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    window.localStorage.removeItem(LEGACY_RECENT_KEY);
  } catch {
    // Storage is a nice-to-have; browsing must keep working without it.
  }
};
