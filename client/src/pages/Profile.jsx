import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { usePreferences } from "../context/preferences-context.js";
import { RoleBadge } from "../components/RoleBadge.jsx";
import { friendlyErrorMessage } from "../utils/errors.js";
import {
  formatConvertedMoney,
  RENT_PERIOD_LABELS,
  savePreferredCurrency,
  SUPPORTED_CURRENCIES,
} from "../utils/format.js";
import { roleLabel } from "../utils/roles.js";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

const inputClass = (hasError) =>
  `border p-3 rounded-lg ${hasError ? "border-red-500" : ""}`;

function ProfileForm({ user, onUpdate }) {
  const { displayCurrency, setDisplayCurrency, rates } = usePreferences();
  const [formData, setFormData] = useState({
    username: user.username || "",
    email: user.email || "",
    password: "",
    preferredCurrency: user.preferredCurrency || displayCurrency || "USD",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => {
    setError(null);
    setSuccess(false);
    setFieldErrors((current) => {
      if (!current[e.target.id]) return current;
      const next = { ...current };
      delete next[e.target.id];
      return next;
    });
    setFormData({
      ...formData,
      [e.target.id]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUpdating(true);
    setError(null);
    setSuccess(false);
    setFieldErrors({});

    const nextErrors = {};

    if (!formData.username.trim()) {
      nextErrors.username = "Username is required.";
    }

    if (!formData.email.trim()) {
      nextErrors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(formData.email)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (formData.password && formData.password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError("Please fix the highlighted fields.");
      setUpdating(false);
      return;
    }

    const payload = {};
    const trimmedUsername = formData.username.trim();
    const normalizedEmail = formData.email.trim().toLowerCase();

    if (trimmedUsername !== user.username) payload.username = trimmedUsername;
    if (normalizedEmail !== user.email) payload.email = normalizedEmail;
    if (formData.password) payload.password = formData.password;
    if (formData.preferredCurrency && formData.preferredCurrency !== user.preferredCurrency) {
      payload.preferredCurrency = formData.preferredCurrency;
    }

    if (Object.keys(payload).length === 0) {
      setError("Change your username, email, password, or currency first.");
      setUpdating(false);
      return;
    }

    try {
      const res = await fetch(`/api/user/${user._id}/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Could not update profile");
      }

      if (data.preferredCurrency) {
        setDisplayCurrency(data.preferredCurrency);
        savePreferredCurrency(data.preferredCurrency);
      }

      onUpdate(data);
      setFormData((current) => ({
        ...current,
        password: "",
        preferredCurrency: data.preferredCurrency || current.preferredCurrency,
      }));
      setSuccess(true);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <label className="flex flex-col gap-1" htmlFor="username">
          <span className="font-medium text-slate-700">Username</span>
          <input
            type="text"
            placeholder="Username"
            id="username"
            required
            className={inputClass(fieldErrors.username)}
            value={formData.username}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.username)}
            aria-describedby={fieldErrors.username ? "username-error" : undefined}
          />
          {fieldErrors.username && (
            <p id="username-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.username}
            </p>
          )}
        </label>

        <label className="flex flex-col gap-1" htmlFor="email">
          <span className="font-medium text-slate-700">Email</span>
          <input
            type="email"
            placeholder="Email"
            id="email"
            required
            className={inputClass(fieldErrors.email)}
            value={formData.email}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
          />
          {fieldErrors.email && (
            <p id="email-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.email}
            </p>
          )}
        </label>

        <label className="flex flex-col gap-1" htmlFor="password">
          <span className="font-medium text-slate-700">
            New password (optional)
          </span>
          <input
            type="password"
            placeholder="Leave blank to keep current password"
            id="password"
            minLength={6}
            className={inputClass(fieldErrors.password)}
            value={formData.password}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "password-error" : undefined}
          />
          {fieldErrors.password && (
            <p id="password-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.password}
            </p>
          )}
        </label>

        <label className="flex flex-col gap-1" htmlFor="preferredCurrency">
          <span className="font-medium text-slate-700">Display currency</span>
          <select
            id="preferredCurrency"
            className="border p-3 rounded-lg bg-white"
            value={formData.preferredCurrency}
            onChange={handleChange}
          >
            {SUPPORTED_CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-500">
            Used for converted prices across the site. Original listing currency is always shown too.
          </span>
        </label>

        <button
          disabled={updating}
          className="bg-slate-700 text-white p-3 rounded-lg uppercase hover:opacity-95 disabled:opacity-80"
        >
          {updating ? "Updating..." : "Update"}
        </button>
      </form>

      {["agent", "owner"].includes(user.role) && (
        <Link
          to="/create-listing"
          className="bg-green-700 text-white p-3 rounded-lg text-center uppercase mt-4 hover:opacity-95"
        >
          Create a listing
        </Link>
      )}
      {user.role === "admin" && (
        <Link
          to="/admin"
          className="bg-slate-900 text-white p-3 rounded-lg text-center uppercase mt-4 hover:opacity-95"
        >
          Admin dashboard
        </Link>
      )}

      {error && (
        <p className="text-red-500 mt-4" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="text-green-700 mt-4" role="status" aria-live="polite">
          Profile updated.
        </p>
      )}

      <p className="mt-6 text-sm text-slate-600">
        Signed in as <span className="font-medium">{user.username}</span>.
      </p>
      <div className="mt-2 text-sm text-slate-600 flex items-center gap-2 flex-wrap">
        <span>Role: {roleLabel(user.role)}</span>
        <RoleBadge role={user.role} />
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Display currency: <span className="font-medium">{displayCurrency}</span>
        {rates ? "" : " (conversion rates unavailable; originals still shown)"}
      </p>
    </>
  );
}

function MyListings() {
  const { displayCurrency, rates } = usePreferences();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;

    const loadListings = async () => {
      try {
        const res = await fetch("/api/listing/mine", {
          credentials: "include",
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || "Could not load your listings");
        }

        if (active) setListings(data.listings || []);
      } catch (err) {
        if (active) setError(friendlyErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadListings();

    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async (listingId) => {
    if (!window.confirm("Delete this listing?")) return;

    try {
      setDeletingId(listingId);
      setError(null);

      const res = await fetch(`/api/listing/delete/${listingId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Could not delete listing");
      }

      setListings((current) =>
        current.filter((listing) => listing._id !== listingId),
      );
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="mt-12 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-semibold">My Listings</h2>
        <p className="text-sm text-slate-600">
          {listings.length} listing{listings.length === 1 ? "" : "s"}
        </p>
      </div>

      {error && (
        <p className="text-red-500" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-slate-600">Loading your listings...</p>
      ) : listings.length === 0 ? (
        <p className="text-slate-600">
          You have not created any listings yet.
        </p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {listings.map((listing) => (
            <article
              key={listing._id}
              className="bg-white border rounded-lg overflow-hidden flex flex-col"
            >
              <Link
                to={`/listing/${listing._id}`}
                className="h-36 bg-slate-200 block"
              >
                {listing.images?.length > 0 ? (
                  <img
                    src={listing.images[0]}
                    alt={listing.name}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-500">
                    No image
                  </div>
                )}
              </Link>
              <div className="p-3 flex flex-col gap-2 flex-1">
                <Link
                  to={`/listing/${listing._id}`}
                  className="font-semibold truncate hover:underline"
                >
                  {listing.name}
                </Link>
                <p className="text-sm text-slate-600 truncate">
                  {listing.address}
                </p>
                <p className="font-semibold">
                  {formatConvertedMoney(
                    listing.discountPrice || listing.regularPrice,
                    listing.currency || "USD",
                    displayCurrency,
                    rates,
                  )}
                  {listing.type === "rent" &&
                    ` ${RENT_PERIOD_LABELS[listing.rentPeriod] || "/ month"}`}
                </p>
                <p className="text-xs text-slate-500 capitalize">
                  {(listing.listingStatus || "active") + " • " + (listing.propertyKind || "house")}
                </p>
                <div className="flex gap-2 mt-auto pt-2">
                  <Link
                    to={`/update-listing/${listing._id}`}
                    className="border border-slate-300 px-3 py-1.5 rounded-lg text-sm hover:bg-slate-50"
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(listing._id)}
                    disabled={deletingId === listing._id}
                    className="border border-red-600 text-red-600 px-3 py-1.5 rounded-lg text-sm hover:bg-red-50 disabled:opacity-60"
                  >
                    {deletingId === listing._id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export const Profile = () => {
  const { user, setUser } = useUser();

  if (!user) {
    return <div className="p-3 max-w-lg mx-auto text-center">Loading...</div>;
  }

  return (
    <div className="p-3 py-8 max-w-5xl mx-auto">
      <h1 className="text-3xl text-center font-semibold mb-7">Profile</h1>
      <div className="max-w-lg mx-auto">
        <ProfileForm key={user._id} user={user} onUpdate={setUser} />
      </div>
      <MyListings />
    </div>
  );
};
