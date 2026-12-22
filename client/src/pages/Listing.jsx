import { useEffect, useRef, useState } from "react";
import {
  FaArrowLeft,
  FaBath,
  FaBed,
  FaBuilding,
  FaChevronLeft,
  FaChevronRight,
  FaCalendarAlt,
  FaCheckCircle,
  FaCouch,
  FaEdit,
  FaFlag,
  FaHome,
  FaLayerGroup,
  FaMapMarkerAlt,
  FaParking,
  FaRulerCombined,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { myListingsReturnPath } from "../utils/sellerListings.js";
import { ListingStatusBadge } from "../components/ListingStatusBadge.jsx";
import { ContactCard } from "../components/ContactCard.jsx";
import { FavoriteButton } from "../components/FavoriteButton.jsx";
import { LocationMap } from "../components/LocationMap.jsx";
import { Modal } from "../components/Modal.jsx";
import { PropertyPhoto } from "../components/PropertyPhoto.jsx";
import { usePreferences } from "../context/preferences-context.js";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import {
  AREA_UNIT_OPTIONS,
  formatArea,
  formatConvertedMoney,
  formatDate,
  formatMoney,
  PROPERTY_KIND_LABELS,
  RENT_PERIOD_LABELS,
} from "../utils/format.js";
import { saveRecentListing } from "../utils/recentListings.js";
import { isPropertySearchPath } from "../utils/savedSearches.js";

const FURNISHING_LABELS = {
  unfurnished: "Unfurnished",
  semi: "Semi-furnished",
  furnished: "Furnished",
};

const REPORT_REASONS = [
  { value: "spam", label: "Spam or scam" },
  { value: "wrong-info", label: "Wrong information" },
  { value: "unavailable", label: "No longer available" },
  { value: "safety", label: "Safety concern" },
  { value: "other", label: "Something else" },
];

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="listing-stat">
      <span className="listing-stat-icon">
        <Icon aria-hidden="true" />
      </span>
      <p className="listing-stat-label">{label}</p>
      <p className="listing-stat-value text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export const Listing = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const fromMyListings = myListingsReturnPath(state?.fromMyListings);
  const { user } = useUser();
  const { displayCurrency, rates } = usePreferences();
  const [listing, setListing] = useState(null);
  const [confirmingAvailability, setConfirmingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const savedStatusRef = useRef(null);
  const showSavedStatus = state?.savedListingId === id;

  useEffect(() => {
    if (showSavedStatus && listing) savedStatusRef.current?.focus();
  }, [showSavedStatus, listing]);
  const [poster, setPoster] = useState(null);
  const [company, setCompany] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [areaUnit, setAreaUnit] = useState("sqm");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [reportStatus, setReportStatus] = useState("idle");
  const [reportMessage, setReportMessage] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    const fetchListing = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`/api/listing/${id}/public`, {
          signal: controller.signal,
          credentials: "include",
        });

        if (!res.ok) {
          throw new Error("Listing not found");
        }

        const data = await res.json();
        setListing(data.listing || data);
        saveRecentListing(data.listing || data);
        setPoster(data.poster || null);
        setCompany(data.company || null);
        setActiveImage(0);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(friendlyErrorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchListing();

    return () => controller.abort();
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm("Delete this listing?")) return;

    try {
      setDeleting(true);

      const res = await fetch(`/api/listing/delete/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Could not delete listing");
      }

      navigate("/");
    } catch (err) {
      setError(friendlyErrorMessage(err));
      setDeleting(false);
    }
  };

  const openReport = () => {
    setReportOpen(true);
    setReportStatus("idle");
    setReportMessage(null);
    setReportReason("spam");
    setReportDetails("");
  };

  const submitReport = async (event) => {
    event.preventDefault();

    try {
      setReportStatus("sending");
      setReportMessage(null);
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          listingId: listing._id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not send report");

      setReportStatus("sent");
      setReportMessage(
        data.message || "Thanks. Our team will review this listing.",
      );
      setReportDetails("");
    } catch (err) {
      setReportStatus("error");
      setReportMessage(friendlyErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="skeleton h-4 w-48" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <div className="skeleton aspect-[16/10] rounded-2xl" />
            <div className="skeleton h-8 w-2/3" />
            <div className="skeleton h-4 w-1/2" />
            <div className="skeleton h-32 w-full" />
          </div>
          <div className="skeleton h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-red-50 text-red-500">
          <FaHome className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold text-slate-900">
          Listing unavailable
        </h1>
        <p className="mt-2 text-sm text-slate-500" role="alert">
          {error}
        </p>
        <Link to={fromMyListings || "/"} className="btn-primary mt-6">
          <FaArrowLeft aria-hidden="true" />
          {fromMyListings ? "Back to My Listings" : "Back to listings"}
        </Link>
      </div>
    );
  }

  if (!listing) {
    return <div className="p-10 text-center text-slate-500">Listing not found.</div>;
  }

  const ownerId =
    typeof listing.userRef === "string"
      ? listing.userRef
      : listing.userRef?._id?.toString();
  const isOwner = user && ownerId === user._id;
  const isAdmin = user?.role === "admin";
  const canEdit = isOwner || isAdmin;
  const confirmAvailability = async () => {
    setConfirmingAvailability(true);
    setAvailabilityError("");
    try {
      const response = await fetch(`/api/listing/${id}/availability`, { method: "PATCH" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not confirm availability");
      setListing((current) => current?._id === id
        ? { ...current, availabilityConfirmedAt: data.availabilityConfirmedAt }
        : current);
    } catch (err) {
      setAvailabilityError(friendlyErrorMessage(err));
    } finally {
      setConfirmingAvailability(false);
    }
  };
  const canDelete =
    isAdmin || (isOwner && !(user?.role === "owner" && listing.type !== "rent"));
  const price =
    listing.offer && listing.discountPrice
      ? listing.discountPrice
      : listing.regularPrice;
  const period =
    listing.type === "rent"
      ? RENT_PERIOD_LABELS[listing.rentPeriod] || "/ month"
      : "";
  const locationLabel = [
    listing.location?.area,
    listing.location?.city,
    listing.location?.region,
    listing.location?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const photos = listing.images || [];
  const currency = listing.currency || "USD";
  const originalPrice = formatMoney(price, currency);
  const displayPrice = formatConvertedMoney(price, currency, displayCurrency, rates);
  const backTo = fromMyListings || (isPropertySearchPath(state?.fromSearch)
    ? state.fromSearch
    : "/?type=" + listing.type);
  const changePhoto = (step) => {
    setActiveImage((current) => (current + step + photos.length) % photos.length);
  };

  return (
    <div className="marketplace listing-page mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-7">
      <nav aria-label="Listing navigation">
        <Link className="listing-back" to={backTo}>
          <FaArrowLeft aria-hidden="true" />
          {fromMyListings ? "Back to My Listings" : "Back to listings"}
        </Link>
      </nav>

      {showSavedStatus && (
        <div ref={savedStatusRef} tabIndex={-1} role="status" className="mt-4 rounded-xl border border-[var(--courtyard-border)] bg-[var(--courtyard-stone)] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <strong>Listing saved</strong>
            <ListingStatusBadge status={listing.listingStatus} />
          </div>
          <p className="market-muted mt-1 text-sm">
            {listing.listingStatus === "pending"
              ? "Your listing will appear in search after approval."
              : !listing.listingStatus || listing.listingStatus === "active"
                ? "Your listing is visible in public search."
                : "Your listing is hidden from public search."}
          </p>
        </div>
      )}

      <section aria-label="Property photos" className={`listing-gallery min-w-0${photos.length > 2 ? " listing-gallery-triptych" : ""}`}>
        <div className="listing-gallery-main">
          <PropertyPhoto
            src={photos[activeImage]}
            alt={listing.name + " · photo " + (activeImage + 1)}
            loading="eager"
          />
          {photos.length > 1 && (
            <>
              <button type="button" className="listing-gallery-prev" onClick={() => changePhoto(-1)} aria-label="Previous photo">
                <FaChevronLeft aria-hidden="true" />
              </button>
              <button type="button" className="listing-gallery-next" onClick={() => changePhoto(1)} aria-label="Next photo">
                <FaChevronRight aria-hidden="true" />
              </button>
              <p className="listing-photo-count" aria-live="polite">{activeImage + 1} / {photos.length}</p>
            </>
          )}
        </div>
        {photos.length > 1 && (
          <div className="listing-thumbnails" role="group" aria-label="Listing images">
            {photos.map((image, index) => (
              <button
                key={image + "-" + index}
                type="button"
                onClick={() => setActiveImage(index)}
                aria-label={"Show image " + (index + 1)}
                aria-pressed={index === activeImage}
                data-gallery-preview={index === (activeImage + 1) % photos.length || index === (activeImage + 2) % photos.length ? "true" : undefined}
              >
                <PropertyPhoto src={image} alt="" decorative />
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="listing-summary">
        <div className="min-w-0">
          <h1>{listing.name}</h1>
          <p className="listing-location">
            <FaMapMarkerAlt aria-hidden="true" />
            {locationLabel || listing.address}
          </p>
        </div>
        <div className="listing-summary-price">
          {price != null && (
            <div>
              <p className="market-price">{originalPrice} {period && <span>{period}</span>}</p>
              {displayPrice !== originalPrice && (
                <p className="market-converted">{displayPrice.slice(originalPrice.length).trim()}</p>
              )}
              {listing.offer && listing.discountPrice && (
                <p className="market-converted">Original: <s>{formatMoney(listing.regularPrice, currency)}</s></p>
              )}
            </div>
          )}
          {!isOwner && (
            <FavoriteButton listingId={listing._id} initialCount={listing.favoriteCount || 0} variant="detail" />
          )}
        </div>
      </div>

      <div className="listing-quick-facts" aria-label="Property facts">
        <Stat icon={FaBed} label="Bedrooms" value={listing.beds ?? "—"} />
        <Stat icon={FaBath} label="Bathrooms" value={listing.baths ?? "—"} />
        {listing.areaSqm ? <Stat icon={FaRulerCombined} label="Area" value={formatArea(listing.areaSqm, areaUnit)} /> : null}
        <Stat icon={FaBuilding} label="Property type" value={PROPERTY_KIND_LABELS[listing.propertyKind] || listing.propertyKind || "Property"} />
      </div>

      {listing.rejectionReason && (isOwner || isAdmin) && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <p className="font-semibold">Admin feedback</p>
          <p>{listing.rejectionReason}</p>
        </div>
      )}
      {listing.listingStatus && listing.listingStatus !== "active" && (isOwner || isAdmin) && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Status: <strong>{listing.listingStatus}</strong>
        </p>
      )}

      <div className={`listing-layout${listing.type === "rent" ? " listing-layout-rental" : ""}`}>
        {listing.type === "rent" && (
          <section aria-labelledby="rental-costs-title" className="card listing-rental-costs p-4 sm:p-5">
            <h2 id="rental-costs-title" className="listing-cost-title">Rental costs and availability</h2>
            <dl className="listing-cost-rows">
              {[
                [!listing.rentPeriod || listing.rentPeriod === "month" ? "Monthly rent" : `Rent ${period}`, price],
                ["Deposit", listing.rentalDeposit],
                ["Agent fee", listing.rentalAgentFee],
              ].map(([label, value]) => (
                <div key={label} className="listing-cost-row">
                  <dt className="market-muted text-sm">{label}</dt>
                  <dd className="font-semibold">{value == null ? "Not provided" : Number(value).toLocaleString("en-US", {
                    style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 20,
                  })}</dd>
                </div>
              ))}
            </dl>
            <p className="listing-availability market-muted text-sm" role="status">
              {listing.listingStatus === "active" && listing.availabilityConfirmedAt
                ? <>Availability last confirmed by the seller on <time dateTime={listing.availabilityConfirmedAt}>{formatDate(listing.availabilityConfirmedAt, undefined, { timeZone: "UTC" })}</time></>
                : "Availability has not been confirmed."}
            </p>
            {isOwner && listing.listingStatus === "active" && (
              <button type="button" className="btn-secondary mt-4" disabled={confirmingAvailability} onClick={confirmAvailability}>
                {confirmingAvailability ? "Confirming…" : "Confirm still available"}
              </button>
            )}
            {availabilityError && <p className="mt-2 text-sm text-red-700" role="alert">{availabilityError}</p>}
          </section>
        )}
        <aside className="listing-side">
          {!isOwner && <ContactCard listing={listing} poster={poster} className="listing-contact" />}
          {(canEdit || canDelete) && (
            <div className="card mt-3 grid gap-2 p-3" aria-label="Manage listing">
              {canEdit && (
                <Link to={`/update-listing/${listing._id}`} state={{ fromMyListings }} className="btn-secondary">
                  <FaEdit aria-hidden="true" /> Edit listing
                </Link>
              )}
              {canDelete && (
                <button type="button" onClick={handleDelete} disabled={deleting} className="btn-danger">
                  <FaTrash aria-hidden="true" /> {deleting ? "Deleting…" : "Delete listing"}
                </button>
              )}
            </div>
          )}
          {isOwner ? (
            <div className="card mt-4 border-brand-200 bg-brand-50/60 p-5">
              <p className="font-display text-sm font-bold text-brand-800">
                This is your listing
              </p>
              <p className="mt-1 text-xs text-brand-700">
                Buyers will see your contact card here. Add a phone number in
                your profile so they can reach you instantly.
              </p>
              <Link to="/profile" className="btn-secondary mt-3 w-full px-3 py-2 text-xs">
                Update contact details
              </Link>
            </div>
          ) : (
            <>
              {company && company.approvalStatus === "approved" && (
                <Link
                  to={`/company/${company.slug}`}
                  className="card mt-4 flex items-center gap-3 p-4 transition hover:border-brand-200 hover:shadow-md"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-brand-50 text-brand-700">
                    {company.logo ? (
                      <img
                        src={company.logo}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <FaBuilding aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {company.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      Listings managed by this agency
                    </span>
                  </span>
                </Link>
              )}

              <button
                type="button"
                onClick={openReport}
                className="btn-ghost mt-2 w-full px-3 py-2 text-xs text-slate-500"
              >
                <FaFlag aria-hidden="true" />
                Report this listing
              </button>
            </>
          )}
        </aside>

        <div className="listing-info min-w-0">
          <section className="card mt-6 p-5 sm:p-6">
            <h2 className="section-title">About this property</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {listing.description}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">Furnishing</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-medium text-slate-800">
                  <FaCouch className="text-slate-400" aria-hidden="true" />
                  {FURNISHING_LABELS[listing.furnishing] || "Unfurnished"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Parking</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-medium text-slate-800">
                  <FaParking className="text-slate-400" aria-hidden="true" />
                  {listing.parking ? "Available" : "Not specified"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Floors</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-medium text-slate-800">
                  <FaLayerGroup className="text-slate-400" aria-hidden="true" />
                  {listing.floors ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Year built</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-medium text-slate-800">
                  <FaCalendarAlt className="text-slate-400" aria-hidden="true" />
                  {listing.yearBuilt || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Area</p>
                <div className="mt-0.5 flex items-center gap-2">
                  <p className="font-medium text-slate-800">
                    {listing.areaSqm
                      ? formatArea(listing.areaSqm, areaUnit)
                      : "—"}
                  </p>
                  {listing.areaSqm ? (
                    <select
                      value={areaUnit}
                      onChange={(event) => setAreaUnit(event.target.value)}
                      aria-label="Area unit"
                      className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-xs"
                    >
                      {AREA_UNIT_OPTIONS.map((unit) => (
                        <option key={unit.value} value={unit.value}>
                          {unit.label}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Listed on</p>
                <p className="mt-0.5 font-medium text-slate-800">
                  {formatDate(listing.createdAt)}
                </p>
              </div>
            </div>
          </section>

          {listing.amenities?.length > 0 && (
            <section className="card mt-6 p-5 sm:p-6">
              <h2 className="section-title">Amenities</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {listing.amenities.map((amenity) => (
                  <li
                    key={amenity}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-700"
                  >
                    <FaCheckCircle
                      className="text-brand-600"
                      aria-hidden="true"
                    />
                    {amenity}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card mt-6 p-5 sm:p-6">
            <h2 className="section-title">Location</h2>
            <p className="mt-2 flex items-start gap-2 text-sm text-slate-600">
              <FaMapMarkerAlt
                className="mt-0.5 shrink-0 text-brand-600"
                aria-hidden="true"
              />
              {locationLabel || listing.address}
            </p>
            <div className="mt-4">
              <LocationMap coordinates={listing.location?.coordinates} />
            </div>
            {!listing.location?.coordinates && (
              <p className="mt-2 text-sm text-slate-500">
                No exact map pin was added for this listing.
              </p>
            )}
          </section>
        </div>
      </div>

      {reportOpen && (
        <Modal
          labelledBy="report-listing-title"
          onClose={() => setReportOpen(false)}
          className="items-center p-4"
        >

          <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="report-listing-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  Report this listing
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Tell us what looks wrong. Reports are private.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close"
                className="btn-ghost p-2 text-slate-500"
              >
                <FaTimes aria-hidden="true" />
              </button>
            </div>

            {reportStatus === "sent" ? (
              <div className="mt-4">
                <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800" role="status">
                  {reportMessage}
                </p>
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="btn-primary mt-4 w-full"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={submitReport} className="mt-4">
                <fieldset className="space-y-2">
                  <legend className="field-label mb-1">Reason</legend>
                  {REPORT_REASONS.map((reason) => (
                    <label
                      key={reason.value}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 text-sm text-slate-700 transition hover:bg-slate-50"
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        value={reason.value}
                        checked={reportReason === reason.value}
                        onChange={(event) =>
                          setReportReason(event.target.value)
                        }
                        className="h-4 w-4 accent-brand-600"
                      />
                      {reason.label}
                    </label>
                  ))}
                </fieldset>

                <label className="mt-4 block">
                  <span className="field-label mb-1 block">
                    Note (optional)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={reportDetails}
                    onChange={(event) => setReportDetails(event.target.value)}
                    placeholder="Add any details that help us review this listing."
                    className="field"
                  />
                </label>

                {reportStatus === "error" && (
                  <p className="mt-3 text-sm text-red-600" role="alert">
                    {reportMessage}
                  </p>
                )}

                <p className="mt-3 text-xs text-slate-500">
                  Signed-in accounts can report each listing once. Guests can
                  report too, with a short rate limit.
                </p>

                <button
                  type="submit"
                  disabled={reportStatus === "sending"}
                  className="btn-primary mt-4 w-full"
                >
                  <FaFlag aria-hidden="true" />
                  {reportStatus === "sending" ? "Sending…" : "Send report"}
                </button>
              </form>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
