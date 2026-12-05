import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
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

export const Listing = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const { displayCurrency, rates } = usePreferences();
  const [listing, setListing] = useState(null);
  const [activeImage, setActiveImage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [areaUnit, setAreaUnit] = useState("sqm");

  useEffect(() => {
    const controller = new AbortController();

    const fetchListing = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`/api/listing/${id}`, {
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error("Listing not found");
        }

        const data = await res.json();
        setListing(data);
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

  if (loading) {
    return <div className="text-center p-10">Loading listing...</div>;
  }

  if (error) {
    return (
      <div className="text-center p-10">
        <p className="text-red-500" role="alert">
          {error}
        </p>
        <Link to="/" className="text-slate-700 underline mt-4 inline-block">
          Back to listings
        </Link>
      </div>
    );
  }

  if (!listing) {
    return <div className="text-center p-10">Listing not found.</div>;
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
  const price = listing.offer ? listing.discountPrice : listing.regularPrice;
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
    <div className="max-w-4xl mx-auto p-3 py-7">
      <div className="w-full">
        {listing.images && listing.images.length > 0 ? (
          <div className="flex flex-col gap-3">
            <img
              src={listing.images[activeImage]}
              alt={`${listing.name} - image ${activeImage + 1}`}
              className="w-full h-72 sm:h-96 object-cover rounded-lg"
            />
            {listing.images.length > 1 && (
              <div
                className="flex gap-2 overflow-x-auto pb-1"
                aria-label="Listing images"
              >
                {listing.images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => setActiveImage(index)}
                    aria-label={`Show image ${index + 1}`}
                    aria-pressed={index === activeImage}
                    className={`shrink-0 rounded border-2 ${
                      index === activeImage
                        ? "border-slate-700"
                        : "border-transparent"
                    }`}
                  >
                    <img
                      src={image}
                      alt=""
                      loading="lazy"
                      className="w-20 h-16 object-cover rounded-sm"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="w-full h-72 bg-slate-200 rounded-lg flex items-center justify-center text-slate-500">
            No images
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="bg-slate-800 text-white px-3 py-1 rounded-full capitalize">
            {listing.type === "rent" ? "For rent" : "For sale"}
          </span>
          {listing.propertyKind && (
            <span className="bg-slate-200 text-slate-800 px-3 py-1 rounded-full">
              {PROPERTY_KIND_LABELS[listing.propertyKind] || listing.propertyKind}
            </span>
          )}
          {listing.listingStatus && listing.listingStatus !== "active" && (
            <span className="bg-amber-100 text-amber-800 px-3 py-1 rounded-full capitalize">
              {listing.listingStatus}
            </span>
          )}
        </div>

        <h1 className="text-3xl font-semibold">{listing.name}</h1>
        <p className="text-slate-600">{locationLabel || listing.address}</p>

        <p className="text-2xl font-bold text-slate-800">
          {formatConvertedMoney(
            price,
            listing.currency || "USD",
            displayCurrency,
            rates,
          )}{" "}
          {period}
        </p>
        {listing.offer && listing.discountPrice && (
          <p className="text-sm text-slate-500">
            Original price:{" "}
            {formatConvertedMoney(
              listing.regularPrice,
              listing.currency || "USD",
              displayCurrency,
              rates,
            )}
          </p>
        )}

        <div className="flex gap-4 text-slate-700 flex-wrap">
          <span>{listing.beds} bed{listing.beds === 1 ? "" : "s"}</span>
          <span>{listing.baths} bath{listing.baths === 1 ? "" : "s"}</span>
          {listing.furnished && <span>Furnished</span>}
          {listing.parking && <span>Parking</span>}
          {listing.floors !== undefined && listing.floors !== null && (
            <span>{listing.floors} floor{listing.floors === 1 ? "" : "s"}</span>
          )}
          {listing.yearBuilt && <span>Built {listing.yearBuilt}</span>}
        </div>

        {listing.areaSqm ? (
          <div className="flex items-center gap-2 text-slate-700 flex-wrap">
            <span className="font-medium">Area:</span>
            <span>{formatArea(listing.areaSqm, areaUnit)}</span>
            <select
              value={areaUnit}
              onChange={(e) => setAreaUnit(e.target.value)}
              aria-label="Area unit"
              className="border rounded p-1 text-sm bg-white"
            >
              {AREA_UNIT_OPTIONS.map((unit) => (
                <option key={unit.value} value={unit.value}>
                  {unit.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <p className="text-slate-700 mt-2 whitespace-pre-line">
          <span className="font-semibold">Description: </span>
          {listing.description}
        </p>

        {listing.amenities?.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="font-semibold text-slate-800">Amenities</p>
            <ul className="flex flex-wrap gap-2">
              {listing.amenities.map((amenity) => (
                <li
                  key={amenity}
                  className="bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-sm"
                >
                  {amenity}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-sm text-slate-500">
          Listed on {formatDate(listing.createdAt)}
        </p>
      </div>

      {locationLabel && (
        <div className="mt-8 flex flex-col gap-2">
          <h2 className="text-xl font-semibold">Location</h2>
          <p className="text-sm text-slate-600">{locationLabel}</p>
          <LocationMap coordinates={listing.location?.coordinates} />
          {!listing.location?.coordinates && (
            <p className="text-sm text-slate-500">
              No map pin was added for this listing.
            </p>
          )}
        </div>
      )}

      {canEdit && (
        <div className="flex gap-3 mt-6">
          <Link
            to={`/update-listing/${listing._id}`}
            className="bg-slate-700 text-white px-4 py-2 rounded-lg"
          >
            Edit listing
          </Link>
          {canDelete && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="border border-red-600 text-red-600 px-4 py-2 rounded-lg hover:bg-red-50 disabled:opacity-60"
            >
              {deleting ? "Deleting..." : "Delete listing"}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
