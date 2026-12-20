import { useEffect, useState } from "react";
import {
  FaBuilding,
  FaCalendarAlt,
  FaCheckCircle,
  FaEnvelope,
  FaGlobe,
  FaLayerGroup,
  FaPhone,
  FaPlus,
  FaShieldAlt,
  FaTrash,
} from "react-icons/fa";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ListingStatusBadge } from "../components/ListingStatusBadge.jsx";
import { listingStatusLabels, myListingsPath } from "../utils/sellerListings.js";
import { ListingCard } from "../components/ListingCard.jsx";
import { RoleBadge } from "../components/RoleBadge.jsx";
import { usePreferences } from "../context/preferences-context.js";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import {
  formatDate,
  SUPPORTED_CURRENCIES,
} from "../utils/format.js";
import { roleLabel } from "../utils/roles.js";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

const inputClass = (hasError) => `field ${hasError ? "field-error" : ""}`;

function ProfileForm({ user, onUpdate }) {
  const { displayCurrency, setDisplayCurrency } = usePreferences();
  const [formData, setFormData] = useState({
    username: user.username || "",
    email: user.email || "",
    password: "",
    currentPassword: "",
    preferredCurrency: user.preferredCurrency || displayCurrency || "USD",
    phone: user.phone || "",
    agencyName: user.agencyName || "",
    languages: (user.languages || []).join(", "),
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

    const changingCredentials = formData.email.trim().toLowerCase() !== user.email || Boolean(formData.password);
    if (changingCredentials && !formData.currentPassword) nextErrors.currentPassword = "Enter your current password.";
    if (formData.password && (formData.password.length < 6 || new TextEncoder().encode(formData.password).length > 72)) {
      nextErrors.password = "Use at least 6 characters and at most 72 bytes.";
    }

    const phoneValue = formData.phone.replace(/[\s()-]/g, "");
    if (phoneValue && !/^\+[1-9]\d{6,14}$/.test(phoneValue)) {
      nextErrors.phone =
        "Use international format, e.g. +923001234567.";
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
    if (changingCredentials) payload.currentPassword = formData.currentPassword;
    if (
      formData.preferredCurrency &&
      formData.preferredCurrency !== user.preferredCurrency
    ) {
      payload.preferredCurrency = formData.preferredCurrency;
    }

    const trimmedPhone = formData.phone.trim();
    if (trimmedPhone !== (user.phone || "")) payload.phone = trimmedPhone;

    const trimmedAgency = formData.agencyName.trim();
    if (trimmedAgency !== (user.agencyName || "")) {
      payload.agencyName = trimmedAgency;
    }

    const nextLanguages = formData.languages
      .split(",")
      .map((language) => language.trim())
      .filter(Boolean);
    const currentLanguages = user.languages || [];
    const languagesChanged =
      nextLanguages.length !== currentLanguages.length ||
      nextLanguages.some(
        (language) =>
          !currentLanguages.some(
            (current) =>
              current.toLowerCase() === language.toLowerCase(),
          ),
      );

    if (languagesChanged) payload.languages = nextLanguages;

    if (Object.keys(payload).length === 0) {
      setError(
        "Change your name, email, password, currency, or contact details first.",
      );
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
      }

      onUpdate(data);
      setFormData((current) => ({
        ...current,
        password: "",
        currentPassword: "",
        preferredCurrency: data.preferredCurrency || current.preferredCurrency,
        phone: data.phone || "",
        agencyName: data.agencyName || "",
        languages: (data.languages || []).join(", "),
      }));
      setSuccess(true);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5" htmlFor="username">
          <span className="field-label">Username</span>
          <input
            type="text"
            placeholder="Username"
            id="username"
            required
            className={inputClass(fieldErrors.username)}
            value={formData.username}
            onChange={handleChange}
            aria-invalid={Boolean(fieldErrors.username)}
            aria-describedby={
              fieldErrors.username ? "username-error" : undefined
            }
          />
          {fieldErrors.username && (
            <p id="username-error" className="text-sm text-red-600" role="alert">
              {fieldErrors.username}
            </p>
          )}
        </label>

        <label className="flex flex-col gap-1.5" htmlFor="email">
          <span className="field-label">Email</span>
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
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {(formData.email.trim().toLowerCase() !== user.email || formData.password) && (
          <label className="flex flex-col gap-1.5" htmlFor="currentPassword">
            <span className="field-label">Current password</span>
            <input id="currentPassword" type="password" autoComplete="current-password" required
              className={inputClass(fieldErrors.currentPassword)} value={formData.currentPassword} onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.currentPassword)}
              aria-describedby={fieldErrors.currentPassword ? "current-password-error" : undefined} />
            {fieldErrors.currentPassword && <span id="current-password-error" className="text-sm text-red-600" role="alert">{fieldErrors.currentPassword}</span>}
          </label>
        )}

        <label className="flex flex-col gap-1.5" htmlFor="password">
          <span className="field-label">New password (optional)</span>
          <input
            type="password"
            placeholder="Leave blank to keep current password"
            id="password"
            minLength={6}
            autoComplete="new-password"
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

        <label className="flex flex-col gap-1.5" htmlFor="preferredCurrency">
          <span className="field-label">Display currency</span>
          <select
            id="preferredCurrency"
            className="field"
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
            Used for converted prices across the site.
          </span>
        </label>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FaPhone className="text-brand-600" aria-hidden="true" />
          Public contact details
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Shown on your listings. Your phone stays hidden until a visitor taps
          “Show phone”.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5" htmlFor="phone">
            <span className="field-label">Phone (international)</span>
            <input
              type="tel"
              placeholder="+92 300 1234567"
              id="phone"
              autoComplete="tel"
              className={inputClass(fieldErrors.phone)}
              value={formData.phone}
              onChange={handleChange}
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
            />
            {fieldErrors.phone && (
              <p id="phone-error" className="text-sm text-red-600" role="alert">
                {fieldErrors.phone}
              </p>
            )}
          </label>

          <label className="flex flex-col gap-1.5" htmlFor="agencyName">
            <span className="field-label">Agency / company (optional)</span>
            <div className="relative">
              <FaBuilding
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Aashiana Properties"
                id="agencyName"
                className="field pl-10"
                value={formData.agencyName}
                onChange={handleChange}
              />
            </div>
          </label>

          <label
            className="flex flex-col gap-1.5 sm:col-span-2"
            htmlFor="languages"
          >
            <span className="field-label">Languages (comma-separated)</span>
            <div className="relative">
              <FaGlobe
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="English, Urdu, Pashto"
                id="languages"
                className="field pl-10"
                value={formData.languages}
                onChange={handleChange}
              />
            </div>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button disabled={updating} type="submit" className="btn-primary">
          {updating ? "Saving…" : "Save changes"}
        </button>
        {success && (
          <p
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700"
            role="status"
            aria-live="polite"
          >
            <FaCheckCircle aria-hidden="true" />
            Profile updated.
          </p>
        )}
      </div>

      {error && (
        <p
          className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600"
          role="alert"
        >
          {error}
        </p>
      )}
    </form>
  );
}

function MyListings() {
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(search);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const status = searchParams.get("listingStatus") || "";
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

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
        if (active) setLoadError(friendlyErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadListings();

    return () => {
      active = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (hash === "#my-listings") document.getElementById("my-listings")?.scrollIntoView();
  }, [hash]);

  const fromMyListings = myListingsPath(status);
  const visibleListings = status ? listings.filter((listing) => (listing.listingStatus || "active") === status) : listings;

  const changeStatusFilter = (event) => {
    const next = new URLSearchParams(searchParams);
    if (event.target.value) next.set("listingStatus", event.target.value);
    else next.delete("listingStatus");
    navigate({ search: next.toString(), hash: "#my-listings" }, { preventScrollReset: true });
  };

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

  const handleStatus = async (listingId, status) => {
    try {
      setUpdatingId(listingId);
      setError(null);

      const res = await fetch(`/api/listing/${listingId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const data = await res.json();

      if (!res.ok || data.success === false) {
        throw new Error(data.message || "Could not update listing status");
      }

      setListings((current) =>
        current.map((listing) => (listing._id === listingId ? data : listing)),
      );
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const renderStatusActions = (listing) => {
    const status = listing.listingStatus || "active";
    const busy = updatingId === listing._id || deletingId === listing._id;

    return (
      <div className="flex flex-wrap gap-1.5">
        {status === "active" && listing.type === "sale" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleStatus(listing._id, "sold")}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            Mark sold
          </button>
        )}
        {status === "active" && listing.type === "rent" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleStatus(listing._id, "rented")}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            Mark rented
          </button>
        )}
        {["active", "pending", "draft"].includes(status) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleStatus(listing._id, "archived")}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            Archive
          </button>
        )}
        {["sold", "rented", "archived"].includes(status) && listing.sellerMayReactivate === true && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleStatus(listing._id, "active")}
            className="btn-secondary px-2.5 py-1.5 text-xs text-brand-700"
          >
            Reactivate
          </button>
        )}
      </div>
    );
  };

  return (
    <section id="my-listings" className="marketplace mt-10 scroll-mt-24 rounded-xl border border-[var(--courtyard-border)] bg-[var(--courtyard-stone)] p-4 sm:p-6" aria-labelledby="my-listings-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="my-listings-title" className="market-section-title">
            My listings
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {!loading && !loadError && (
              <span role="status">{visibleListings.length} of {listings.length} listings</span>
            )}
          </p>
        </div>
        <Link to="/create-listing" className="btn-primary">
          <FaPlus aria-hidden="true" />
          New listing
        </Link>
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      {!loading && !loadError && (listings.length > 0 || status) && (
        <label className="mt-4 block max-w-xs">
          <span className="field-label">Listing status</span>
          <select value={status} onChange={changeStatusFilter} className="field mt-1">
            <option value="">All statuses</option>
            {status && !Object.hasOwn(listingStatusLabels, status) && <option value={status}>{status}</option>}
            {Object.entries(listingStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      )}

      {loadError ? (
        <div className="card mt-5 space-y-3 p-4">
          <p role="alert" className="text-sm text-red-700">{loadError}</p>
          <button type="button" className="btn-secondary" onClick={() => {
            setLoading(true);
            setLoadError("");
            setLoadAttempt((attempt) => attempt + 1);
          }}>Try again</button>
        </div>
      ) : loading ? (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >
              <div className="skeleton aspect-[4/3] rounded-none" />
              <div className="space-y-3 p-4">
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : status && visibleListings.length === 0 ? (
        <p className="card mt-5 p-4 text-sm">No listings match this status.</p>
      ) : listings.length === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
            <FaLayerGroup className="h-6 w-6" aria-hidden="true" />
          </span>
          <h3 className="mt-4 font-display text-lg font-bold text-slate-900">
            No listings yet
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Submit a property for review. Approved listings appear in public search.
          </p>
          <Link to="/create-listing" className="btn-primary mt-5">
            <FaPlus aria-hidden="true" />
            Create a listing
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleListings.map((listing) => (
            <ListingCard
              key={listing._id}
              listing={listing}
              variant="seller"
              fromMyListings={fromMyListings}
              actions={
                <div className="space-y-2">
                  <ListingStatusBadge status={listing.listingStatus} />
                  {listing.listingStatus === "pending" && (
                    <p className="text-xs text-[var(--courtyard-muted)]">Hidden from public search until approved.</p>
                  )}
                  {listing.listingStatus === "archived" && listing.rejectionReason && (
                    <p className="break-words text-sm text-red-800">Review feedback: {listing.rejectionReason}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/update-listing/${listing._id}`}
                      state={{ fromMyListings }}
                      className="btn-secondary flex-1 px-3 py-2 text-xs"
                    >
                      Edit listing
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(listing._id)}
                      disabled={deletingId === listing._id || updatingId === listing._id}
                      className="btn-danger flex-1 px-3 py-2 text-xs"
                    >
                      <FaTrash aria-hidden="true" />
                      {deletingId === listing._id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                  {["sold", "rented", "archived"].includes(listing.listingStatus) && !listing.sellerMayReactivate && (
                    <p className="text-xs text-[var(--courtyard-muted)]">An admin must approve this listing before it can go live again.</p>
                  )}
                  {renderStatusActions(listing)}
                </div>
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}

export const Profile = () => {
  const { user, setUser } = useUser();
  const { displayCurrency } = usePreferences();

  if (!user) {
    return (
      <div className="p-10 text-center text-slate-500">Loading profile…</div>
    );
  }

  const canList = ["agent", "owner", "company"].includes(user.role);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <section className="card overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-brand-600 via-brand-500 to-teal-500 sm:h-28" />
        <div className="flex flex-col gap-5 px-5 pb-5 sm:flex-row sm:items-end sm:justify-between sm:px-7">
          <div className="flex items-end gap-4">
            <span className="-mt-10 grid h-20 w-20 shrink-0 place-items-center rounded-2xl border-4 border-white bg-gradient-to-br from-brand-500 to-brand-700 font-display text-2xl font-extrabold text-white shadow-lg">
              {user.username?.charAt(0).toUpperCase() || "U"}
            </span>
            <div className="min-w-0 pb-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-display text-2xl font-extrabold tracking-tight text-slate-900">
                  {user.username}
                </h1>
                <RoleBadge role={user.role} />
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                <FaEnvelope aria-hidden="true" />
                {user.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pb-1">
            {canList && (
              <Link to="/create-listing" className="btn-primary">
                <FaPlus aria-hidden="true" />
                Create listing
              </Link>
            )}
            {user.role === "admin" && (
              <Link to="/admin" className="btn-secondary">
                <FaShieldAlt aria-hidden="true" />
                Admin dashboard
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <section className="card p-5 sm:p-6">
          <div className="mb-5 border-b border-slate-100 pb-4">
            <h2 className="section-title">Account settings</h2>
            <p className="mt-1 text-sm text-slate-500">
              Update your public details and preferred display currency.
            </p>
          </div>
          <ProfileForm key={user._id} user={user} onUpdate={setUser} />
        </section>

        <aside className="card p-5">
          <h2 className="section-title text-lg">Account overview</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Role</dt>
              <dd className="font-medium text-slate-800">
                {roleLabel(user.role)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Status</dt>
              <dd className="inline-flex items-center gap-1.5 font-medium text-brand-700">
                <FaCheckCircle aria-hidden="true" />
                {user.status || "active"}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Display currency</dt>
              <dd className="font-medium text-slate-800">{displayCurrency}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Member since</dt>
              <dd className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <FaCalendarAlt
                  className="text-slate-400"
                  aria-hidden="true"
                />
                {user.createdAt ? formatDate(user.createdAt) : "—"}
              </dd>
            </div>
          </dl>

          <div className="mt-5 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
            Manage your listings below. Active listings appear in public search.
          </div>
        </aside>
      </div>

      <MyListings />
    </div>
  );
};
