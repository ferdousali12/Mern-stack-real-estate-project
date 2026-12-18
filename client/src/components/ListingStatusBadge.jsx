import { listingStatusLabels } from "../utils/sellerListings.js";

export function ListingStatusBadge({ status = "active" }) {
  const tone = status === "active"
    ? "bg-emerald-100 text-emerald-900"
    : status === "pending"
      ? "bg-amber-100 text-amber-900"
      : "bg-stone-100 text-stone-800";

  return (
    <span className={`inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
      {listingStatusLabels[status] || status}
    </span>
  );
}
