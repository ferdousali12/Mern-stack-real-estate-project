import { Link } from "react-router-dom";
import {
  FaArrowRight,
  FaBath,
  FaBed,
  FaHome,
  FaMapMarkerAlt,
  FaRulerCombined,
} from "react-icons/fa";
import { usePreferences } from "../context/preferences-context.js";
import { FavoriteButton } from "./FavoriteButton.jsx";
import { PropertyPhoto } from "./PropertyPhoto.jsx";
import {
  formatArea,
  formatConvertedMoney,
  formatDate,
  formatMoney,
  PROPERTY_KIND_LABELS,
  RENT_PERIOD_LABELS,
} from "../utils/format.js";

const STATUS_LABELS = {
  draft: "Draft",
  pending: "Pending review",
  active: "Active",
  sold: "Sold",
  rented: "Rented",
  archived: "Archived",
};

const STATUS_TONES = {
  draft: "bg-slate-700 text-white",
  pending: "bg-amber-400 text-amber-950",
  sold: "bg-slate-900 text-white",
  rented: "bg-brand-600 text-white",
  archived: "bg-slate-500 text-white",
};

export function ListingCard({ listing, actions, variant, returnTo, fromMyListings }) {
  const { displayCurrency, rates } = usePreferences();

  const price =
    listing.offer && listing.discountPrice
      ? listing.discountPrice
      : listing.regularPrice;
  const period =
    listing.type === "rent"
      ? RENT_PERIOD_LABELS[listing.rentPeriod] || "/ month"
      : "";
  const locationLabel =
    [
      listing.location?.area,
      listing.location?.city,
      listing.location?.region,
    ]
      .filter(Boolean)
      .join(", ") || listing.address;

  if (variant) {
    const originalPrice = formatMoney(price, listing.currency);
    const displayPrice = formatConvertedMoney(price, listing.currency, displayCurrency, rates);
    const showAvailability = variant === "result" && listing.type === "rent";
    const confirmedAt = listing.listingStatus === "active" && listing.availabilityConfirmedAt;
    const href = "/listing/" + listing._id;
    const state = fromMyListings ? { fromMyListings } : returnTo ? { fromSearch: returnTo } : undefined;

    return (
      <article className={`market-card market-card-${variant}`}>
        <Link to={href} state={state} aria-label={listing.name} className="market-card-image">
          <PropertyPhoto src={listing.images?.[0]} alt="" />
        </Link>
        {variant !== "seller" && (
          <div className="market-card-save">
            <FavoriteButton listingId={listing._id} initialCount={listing.favoriteCount || 0} />
          </div>
        )}
        <div className="market-card-copy">
          <p className="market-price">
            {originalPrice} {period && <span>{period}</span>}
          </p>
          {displayPrice !== originalPrice && (
            <p className="market-converted">{displayPrice.slice(originalPrice.length).trim()}</p>
          )}
          <Link className="market-card-title" to={href} state={state}>{listing.name}</Link>
          <p className="market-card-location">{locationLabel}</p>
          <div className="market-card-facts">
            <span>{listing.beds} beds</span>
            <span>{listing.baths} baths</span>
            {listing.areaSqm ? <span>{formatArea(listing.areaSqm, "sqft")}</span> : null}
          </div>
          {showAvailability && (
            <p className="market-muted mt-2 border-t border-[var(--courtyard-border)] pt-2 text-xs leading-relaxed">
              {confirmedAt ? (
                <>
                  Availability last confirmed by seller{" "}
                  <time dateTime={confirmedAt} className="whitespace-nowrap font-semibold">
                    {formatDate(confirmedAt, undefined, { timeZone: "UTC" })}
                  </time>
                </>
              ) : (
                "Availability has not been confirmed."
              )}
            </p>
          )}
          {actions && <div className="mt-3 border-t border-[var(--courtyard-border)] pt-3">{actions}</div>}
        </div>
      </article>
    );
  }

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/5">
      <Link
        to={`/listing/${listing._id}`}
        className="relative block aspect-[4/3] overflow-hidden bg-slate-100"
      >
        {listing.images?.length > 0 ? (
          <img
            src={listing.images[0]}
            alt={listing.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
            <FaHome className="h-10 w-10" aria-hidden="true" />
            <span className="sr-only">No image</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur">
            {listing.type === "rent" ? "For rent" : "For sale"}
          </span>
          {listing.offer && (
            <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-950">
              Offer
            </span>
          )}
        </div>

        {listing.propertyKind && (
          <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-700 backdrop-blur">
            {PROPERTY_KIND_LABELS[listing.propertyKind] || listing.propertyKind}
          </span>
        )}

        {listing.listingStatus && listing.listingStatus !== "active" && (
          <span
            className={`absolute bottom-3 right-3 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide backdrop-blur ${
              STATUS_TONES[listing.listingStatus] || "bg-slate-900 text-white"
            }`}
          >
            {STATUS_LABELS[listing.listingStatus] || listing.listingStatus}
          </span>
        )}
      </Link>

      <div className="absolute right-3 top-3 z-10">
        <FavoriteButton
          listingId={listing._id}
          initialCount={listing.favoriteCount || 0}
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <Link
            to={`/listing/${listing._id}`}
            className="line-clamp-1 font-display text-[15px] font-bold text-slate-900 transition hover:text-brand-700"
          >
            {listing.name}
          </Link>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <FaMapMarkerAlt className="shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">{locationLabel}</span>
          </p>
        </div>

        <p className="font-display text-lg font-extrabold tracking-tight text-slate-900">
          {formatConvertedMoney(
            price,
            listing.currency || "USD",
            displayCurrency,
            rates,
          )}{" "}
          <span className="text-xs font-medium text-slate-500">{period}</span>
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <FaBed className="text-slate-400" aria-hidden="true" />
            {listing.beds} bed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FaBath className="text-slate-400" aria-hidden="true" />
            {listing.baths} bath
          </span>
          {listing.areaSqm ? (
            <span className="inline-flex items-center gap-1.5">
              <FaRulerCombined className="text-slate-400" aria-hidden="true" />
              {formatArea(listing.areaSqm, "sqft")}
            </span>
          ) : null}
        </div>

        {actions ? <div className="pt-1">{actions}</div> : null}

        {!actions ? (
          <Link
            to={`/listing/${listing._id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 transition group-hover:gap-2.5"
          >
            View details
            <FaArrowRight className="text-xs" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </article>
  );
}
