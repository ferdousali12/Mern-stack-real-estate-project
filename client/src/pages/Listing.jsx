import { useEffect, useState } from "react";
import {
  FaArrowLeft,
  FaBath,
  FaBed,
  FaBuilding,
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
import { Link, useNavigate, useParams } from "react-router-dom";
import { ContactCard } from "../components/ContactCard.jsx";
import { FavoriteButton } from "../components/FavoriteButton.jsx";
import { LocationMap } from "../components/LocationMap.jsx";
import { usePreferences } from "../context/preferences-context.js";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import {
  AREA_UNIT_OPTIONS,
  formatArea,
  formatConvertedMoney,
  formatDate,
  PROPERTY_KIND_LABELS,
  RENT_PERIOD_LABELS,
} from "../utils/format.js";
import { saveRecentListing } from "../utils/recentListings.js";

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
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-500">
        <Icon aria-hidden="true" />
      </span>
      <p className="mt-2 text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export const Listing = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const { displayCurrency, rates } = usePreferences();
  const [listing, setListing] = useState(null);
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
        <Link to="/" className="btn-primary mt-6">
          <FaArrowLeft aria-hidden="true" />
          Back to listings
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 lg:py-10 lg:pb-10">
      <nav className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
        <Link to="/" className="transition hover:text-brand-700">
          Home
        </Link>
        <span>/</span>
        <Link
          to={`/?type=${listing.type}`}
          className="transition hover:text-brand-700"
        >
          {listing.type === "rent" ? "For rent" : "For sale"}
        </Link>
        {listing.location?.city && (
          <>
            <span>/</span>
            <span className="text-slate-700">{listing.location.city}</span>
          </>
        )}
      </nav>

      <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div className="min-w-0">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            {listing.images?.length > 0 ? (
              <div className="relative">
                <img
                  src={listing.images[activeImage]}
                  alt={`${listing.name} - image ${activeImage + 1}`}
                  className="aspect-[16/10] w-full object-cover"
                />
                {listing.images.length > 1 && (
                  <span className="absolute bottom-3 right-3 rounded-full bg-slate-900/75 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                    {activeImage + 1} / {listing.images.length}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
                <FaHome className="h-10 w-10" aria-hidden="true" />
                <span className="text-sm font-medium">No photos added yet</span>
              </div>
            )}
          </div>

          {listing.images?.length > 1 && (
            <div
              className="mt-3 flex gap-2 overflow-x-auto pb-1"
              aria-label="Listing images"
            >
              {listing.images.map((image, index) => (
                <button
                  key={`${image}-${index}`}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  aria-label={`Show image ${index + 1}`}
                  aria-pressed={index === activeImage}
                  className={`shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    index === activeImage
                      ? "border-brand-600"
                      : "border-transparent hover:border-slate-300"
                  }`}
                >
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    className="h-16 w-24 object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-slate-900 px-3 py-1 font-semibold uppercase tracking-wide text-white">
              {listing.type === "rent" ? "For rent" : "For sale"}
            </span>
            {listing.propertyKind && (
              <span className="rounded-full bg-brand-50 px-3 py-1 font-semibold text-brand-700">
                {PROPERTY_KIND_LABELS[listing.propertyKind] ||
                  listing.propertyKind}
              </span>
            )}
            {listing.offer && (
              <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">
                Special offer
              </span>
            )}
            {listing.listingStatus && listing.listingStatus !== "active" && (
              <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold capitalize text-amber-800">
                {listing.listingStatus}
              </span>
            )}
          </div>

          {listing.rejectionReason && (isOwner || isAdmin) && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p className="font-semibold">Admin feedback</p>
              <p className="mt-1">{listing.rejectionReason}</p>
            </div>
          )}

          {listing.listingStatus &&
            listing.listingStatus !== "active" &&
            (isOwner || isAdmin) && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                This listing is <strong>{listing.listingStatus}</strong> and is
                only visible to you and admins.
              </div>
            )}

          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {listing.name}
            </h1>
            {!isOwner && (
              <FavoriteButton
                listingId={listing._id}
                initialCount={listing.favoriteCount || 0}
                variant="detail"
                className="shrink-0"
              />
            )}
          </div>
          <p className="mt-2 flex items-center gap-2 text-slate-500">
            <FaMapMarkerAlt className="shrink-0 text-brand-600" aria-hidden="true" />
            {locationLabel || listing.address}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat
              icon={FaBed}
              label="Bedrooms"
              value={listing.beds}
            />
            <Stat
              icon={FaBath}
              label="Bathrooms"
              value={listing.baths}
            />
            <Stat
              icon={FaRulerCombined}
              label="Area"
              value={
                listing.areaSqm ? formatArea(listing.areaSqm, areaUnit) : "—"
              }
            />
            <Stat
              icon={FaBuilding}
              label="Type"
              value={
                PROPERTY_KIND_LABELS[listing.propertyKind] ||
                listing.propertyKind ||
                "Property"
              }
            />
          </div>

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

        <aside className="lg:sticky lg:top-24">
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 bg-gradient-to-br from-brand-50 to-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                {listing.type === "rent" ? "Monthly rent" : "Asking price"}
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold leading-tight text-slate-900">
                {formatConvertedMoney(
                  price,
                  listing.currency || "USD",
                  displayCurrency,
                  rates,
                )}
              </p>
              {period && (
                <p className="mt-0.5 text-sm font-medium text-slate-500">
                  {period}
                </p>
              )}
              {listing.offer && listing.discountPrice && (
                <p className="mt-2 text-xs text-slate-500">
                  Original:{" "}
                  <span className="line-through">
                    {formatConvertedMoney(
                      listing.regularPrice,
                      listing.currency || "USD",
                      displayCurrency,
                      rates,
                    )}
                  </span>
                </p>
              )}
            </div>

            <dl className="divide-y divide-slate-100 px-5 text-sm">
              <div className="flex items-center justify-between py-3">
                <dt className="text-slate-500">Property type</dt>
                <dd className="font-medium capitalize text-slate-800">
                  {PROPERTY_KIND_LABELS[listing.propertyKind] ||
                    listing.propertyKind}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-slate-500">Listing type</dt>
                <dd className="font-medium capitalize text-slate-800">
                  {listing.type === "rent" ? "For rent" : "For sale"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-slate-500">Status</dt>
                <dd className="font-medium capitalize text-slate-800">
                  {listing.listingStatus || "active"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-slate-500">Currency</dt>
                <dd className="font-medium text-slate-800">
                  {listing.currency || "USD"}
                </dd>
              </div>
            </dl>

            <div className="space-y-2 border-t border-slate-100 p-4">
              {canEdit && (
                <Link
                  to={`/update-listing/${listing._id}`}
                  className="btn-primary w-full"
                >
                  <FaEdit aria-hidden="true" />
                  Edit listing
                </Link>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="btn-danger w-full"
                >
                  <FaTrash aria-hidden="true" />
                  {deleting ? "Deleting…" : "Delete listing"}
                </button>
              )}
              <Link to="/" className="btn-secondary w-full">
                <FaArrowLeft aria-hidden="true" />
                Back to listings
              </Link>
            </div>
          </div>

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

              <ContactCard listing={listing} poster={poster} className="mt-4" />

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

          <p className="mt-3 px-2 text-xs leading-relaxed text-slate-400">
            Prices are shown in your selected currency ({displayCurrency})
            using cached exchange rates. The original listing currency is
            always preserved.
          </p>
        </aside>
      </div>

      {!isOwner && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_-12px_rgba(15,23,42,0.25)] backdrop-blur lg:hidden">
          <ContactCard listing={listing} poster={poster} compact />
        </div>
      )}

      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-listing-title"
        >
          <button
            type="button"
            aria-label="Close report dialog"
            onClick={() => setReportOpen(false)}
            className="absolute inset-0 bg-slate-950/50"
          />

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
                <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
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
        </div>
      )}
    </div>
  );
};
