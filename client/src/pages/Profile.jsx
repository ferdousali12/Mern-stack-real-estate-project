import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { RoleBadge } from "../components/RoleBadge.jsx";
import { friendlyErrorMessage } from "../utils/errors.js";
import { formatMoney } from "../utils/format.js";
import { roleLabel } from "../utils/roles.js";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

const inputClass = (hasError) =>
  `border p-3 rounded-lg ${hasError ? "border-red-500" : ""}`;

function ProfileForm({ user, onUpdate }) {
  const [formData, setFormData] = useState({
    username: user.username || "",
    email: user.email || "",
    password: "",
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

    const validationErrors = {};
    const username = formData.username.trim();
    const email = formData.email.trim();

    if (!username) {
      validationErrors.username = "Username is required.";
    } else if (username.length < 3) {
      validationErrors.username = "Username must be at least 3 characters.";
    }

    if (!email) {
      validationErrors.email = "Email is required.";
    } else if (!EMAIL_PATTERN.test(email)) {
      validationErrors.email = "Enter a valid email address.";
    }

    if (formData.password && formData.password.length < 6) {
      validationErrors.password = "Password must be at least 6 characters.";
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setFieldErrors({});

    try {
      setUpdating(true);
      setError(null);
      setSuccess(false);

      const res = await fetch(`/api/user/${user._id}/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Profile update failed");
      }

      onUpdate(data);
      setFormData((current) => ({ ...current, password: "" }));
      setSuccess(true);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <>
      <div className="flex flex-col items-center gap-2 mb-7">
        <div className="h-20 w-20 rounded-full bg-slate-300 flex items-center justify-center text-3xl font-semibold text-slate-600">
          {user.username?.charAt(0).toUpperCase()}
        </div>
        <p className="flex items-center gap-2 font-semibold text-slate-800">
          {user.username}
          <RoleBadge role={user.role} />
        </p>
        <p className="text-slate-600">{user.email}</p>
        <p className="text-slate-600">
          Account type: {roleLabel(user.role)}
        </p>
      </div>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
        <label className="flex flex-col gap-1" htmlFor="username">
          <span className="font-medium text-slate-700">Username</span>
          <input
            type="text"
            placeholder="username"
            className={inputClass(fieldErrors.username)}
            id="username"
            required
            minLength={3}
            value={formData.username}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.username)}
            aria-describedby={
              fieldErrors.username ? "profile-username-error" : undefined
            }
          />
          {fieldErrors.username && (
            <p
              id="profile-username-error"
              className="text-sm text-red-600"
              role="alert"
            >
              {fieldErrors.username}
            </p>
          )}
        </label>

        <label className="flex flex-col gap-1" htmlFor="email">
          <span className="font-medium text-slate-700">Email</span>
          <input
            type="email"
            placeholder="email"
            className={inputClass(fieldErrors.email)}
            id="email"
            required
            value={formData.email}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={
              fieldErrors.email ? "profile-email-error" : undefined
            }
          />
          {fieldErrors.email && (
            <p
              id="profile-email-error"
              className="text-sm text-red-600"
              role="alert"
            >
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
            placeholder="new password (optional)"
            className={inputClass(fieldErrors.password)}
            id="password"
            minLength={6}
            value={formData.password}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "profile-password-error" : undefined
            }
          />
          {fieldErrors.password && (
            <p
              id="profile-password-error"
              className="text-sm text-red-600"
              role="alert"
            >
              {fieldErrors.password}
            </p>
          )}
        </label>

        <button
          disabled={updating}
          className="bg-slate-700 text-white p-3 rounded-lg uppercase hover:opacity-95 disabled:opacity-80"
        >
          {updating ? "Updating..." : "Update profile"}
        </button>
        {error && (
          <p className="text-red-500" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="text-green-600" role="status">
            Profile updated.
          </p>
        )}
      </form>

      {["agent", "owner"].includes(user.role || "buyer") && (
        <Link
          to="/create-listing"
          className="block mt-7 text-center bg-slate-200 p-3 rounded-lg hover:bg-slate-300"
        >
          Create a listing
        </Link>
      )}
    </>
  );
}

function MyListings() {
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
                  {formatMoney(listing.discountPrice || listing.regularPrice)}
                  {listing.type === "rent" && " / month"}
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
