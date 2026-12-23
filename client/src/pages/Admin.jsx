import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaBan,
  FaBuilding,
  FaCheckCircle,
  FaClipboardList,
  FaExternalLinkAlt,
  FaFlag,
  FaSearch,
  FaShieldAlt,
  FaStar,
  FaTools,
  FaTrash,
  FaUserShield,
  FaUsers,
} from "react-icons/fa";
import { Link, useSearchParams } from "react-router-dom";
import { ProviderApprovals } from "../components/ProviderApprovals.jsx";
import { RoleBadge } from "../components/RoleBadge.jsx";
import { friendlyErrorMessage } from "../utils/errors.js";
import {
  formatDate,
  formatMoney,
  PROPERTY_KIND_LABELS,
} from "../utils/format.js";

const roles = ["admin", "agent", "owner", "buyer", "company", "provider"];
const statuses = ["active", "disabled"];

const LISTING_STATUS_FILTERS = [
  { value: "pending", label: "Pending" },
  { value: "active", label: "Active" },
  { value: "sold", label: "Sold" },
  { value: "rented", label: "Rented" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All" },
];

const LISTING_STATUS_STYLES = {
  pending: "bg-amber-100 text-amber-800",
  active: "bg-brand-100 text-brand-800",
  sold: "bg-slate-200 text-slate-800",
  rented: "bg-teal-100 text-teal-800",
  archived: "bg-slate-100 text-slate-600",
  draft: "bg-slate-100 text-slate-600",
};

const REPORT_STATUS_FILTERS = [
  { value: "new", label: "New" },
  { value: "reviewing", label: "Reviewing" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
];

const REPORT_STATUS_STYLES = {
  new: "bg-amber-100 text-amber-800",
  reviewing: "bg-blue-100 text-blue-800",
  resolved: "bg-brand-100 text-brand-800",
};

const REPORT_REASON_LABELS = {
  spam: "Spam or scam",
  "wrong-info": "Wrong information",
  unavailable: "No longer available",
  safety: "Safety concern",
  other: "Other",
};

const COMPANY_STATUS_FILTERS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
];

const COMPANY_STATUS_STYLES = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-brand-100 text-brand-800",
  rejected: "bg-red-100 text-red-700",
};

function StatCard({ icon: Icon, label, value, tone = "brand" }) {
  const tones = {
    brand: "bg-brand-50 text-brand-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-600",
    slate: "bg-slate-100 text-slate-600",
  };

  return (
    <div className="card flex items-center gap-3 p-4">
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tones[tone]}`}
      >
        <Icon aria-hidden="true" />
      </span>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="font-display text-xl font-extrabold text-slate-900">
          {value}
        </p>
      </div>
    </div>
  );
}

function UsersPanel({ users, setUsers, setError }) {
  const [query, setQuery] = useState("");

  const updateUser = async (userId, field, value) => {
    try {
      setError(null);
      const res = await fetch(`/api/admin/users/${userId}/${field}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ [field]: value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not update user");
      setUsers((current) =>
        current.map((item) => (item._id === userId ? data : item)),
      );
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const stats = useMemo(
    () => ({
      total: users.length,
      active: users.filter((user) => (user.status || "active") === "active")
        .length,
      disabled: users.filter((user) => user.status === "disabled").length,
      admins: users.filter((user) => user.role === "admin").length,
    }),
    [users],
  );

  const visibleUsers = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return users;

    return users.filter(
      (user) =>
        user.username?.toLowerCase().includes(term) ||
        user.email?.toLowerCase().includes(term) ||
        user.role?.toLowerCase().includes(term),
    );
  }, [users, query]);

  return (
    <>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={FaUsers} label="Total users" value={stats.total} />
        <StatCard
          icon={FaCheckCircle}
          label="Active"
          value={stats.active}
          tone="brand"
        />
        <StatCard
          icon={FaBan}
          label="Disabled"
          value={stats.disabled}
          tone="red"
        />
        <StatCard
          icon={FaUserShield}
          label="Admins"
          value={stats.admins}
          tone="slate"
        />
      </div>

      <section className="card mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            All accounts
          </h2>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:bg-white">
            <FaSearch className="text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, email, or role…"
              aria-label="Search users"
              className="w-52 bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleUsers.map((item) => (
                <tr key={item._id} className="transition hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-xs font-bold text-white">
                        {item.username?.charAt(0).toUpperCase() || "U"}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {item.username}
                        </p>
                        <div className="mt-0.5">
                          <RoleBadge role={item.role} />
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{item.email}</td>
                  <td className="px-4 py-3">
                    <select
                      className="field w-auto py-1.5 text-xs capitalize"
                      value={item.role}
                      onChange={(event) =>
                        updateUser(item._id, "role", event.target.value)
                      }
                      aria-label={`Role for ${item.username}`}
                    >
                      {roles.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      className={`field w-auto py-1.5 text-xs capitalize ${
                        item.status === "disabled" ? "text-red-600" : ""
                      }`}
                      value={item.status || "active"}
                      onChange={(event) =>
                        updateUser(item._id, "status", event.target.value)
                      }
                      aria-label={`Status for ${item.username}`}
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {visibleUsers.length === 0 && (
          <p className="p-8 text-center text-sm text-slate-500">
            No accounts match &ldquo;{query}&rdquo;.
          </p>
        )}
      </section>
    </>
  );
}

function ListingsPanel({ setError }) {
  const [listings, setListings] = useState([]);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadListings = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        listingStatus: statusFilter,
        limit: "50",
      });
      if (query.trim()) params.set("searchTerm", query.trim());

      const res = await fetch(`/api/listing/get?${params.toString()}`, {
        credentials: "include",
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Could not load listings");

      setListings(data.listings || []);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, query, setError]);

  useEffect(() => {
    const timer = setTimeout(loadListings, 250);
    return () => clearTimeout(timer);
  }, [loadListings]);

  const act = async (listingId, action) => {
    try {
      setBusyId(listingId);
      setError(null);

      let res;

      if (action.type === "delete") {
        if (!window.confirm("Delete this listing permanently?")) return;
        res = await fetch(`/api/listing/delete/${listingId}`, {
          method: "DELETE",
          credentials: "include",
        });
      } else if (action.type === "feature") {
        res = await fetch(`/api/listing/${listingId}/feature`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ featured: action.featured }),
        });
      } else {
        res = await fetch(`/api/listing/${listingId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            status: action.status,
            rejectionReason: action.rejectionReason,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not update listing");

      if (action.type === "delete") {
        setListings((current) =>
          current.filter((listing) => listing._id !== listingId),
        );
      } else {
        setListings((current) =>
          current.map((listing) =>
            listing._id === listingId ? data : listing,
          ),
        );
      }
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const reject = (listing) => {
    const reason = window.prompt(
      "Why is this listing being rejected? The poster will see this reason.",
      "Please add clear photos and a more complete description.",
    );
    if (reason === null) return;
    act(listing._id, {
      status: "archived",
      rejectionReason: reason.trim(),
    });
  };

  return (
    <>
      <section className="card mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Listing moderation
          </h2>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:bg-white">
            <FaSearch className="text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title, city, or address…"
              aria-label="Search listings"
              className="w-56 bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 p-4">
          {LISTING_STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatusFilter(filter.value)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                statusFilter === filter.value
                  ? "bg-brand-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="skeleton h-16 rounded-xl" />
            ))}
          </div>
        ) : listings.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No listings match this filter.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {listings.map((listing) => (
              <li
                key={listing._id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {listing.images?.[0] ? (
                    <img
                      src={listing.images[0]}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/listing/${listing._id}`}
                      className="truncate font-semibold text-slate-900 hover:text-brand-700"
                    >
                      {listing.name}
                    </Link>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        LISTING_STATUS_STYLES[listing.listingStatus] ||
                        "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {listing.listingStatus}
                    </span>
                    {listing.featured && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        <FaStar aria-hidden="true" />
                        Featured
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {PROPERTY_KIND_LABELS[listing.propertyKind] ||
                      listing.propertyKind}{" "}
                    · {listing.type === "rent" ? "For rent" : "For sale"} ·{" "}
                    {formatMoney(
                      listing.regularPrice,
                      listing.currency || "USD",
                    )}
                  </p>
                  {listing.rejectionReason && (
                    <p className="mt-1 text-xs text-red-600">
                      Reason: {listing.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {listing.listingStatus !== "active" && (
                    <button
                      type="button"
                      disabled={busyId === listing._id}
                      onClick={() => act(listing._id, { status: "active" })}
                      className="btn-primary px-2.5 py-1.5 text-xs"
                    >
                      <FaCheckCircle aria-hidden="true" />
                      Approve
                    </button>
                  )}
                  {listing.listingStatus === "pending" && (
                    <button
                      type="button"
                      disabled={busyId === listing._id}
                      onClick={() => reject(listing)}
                      className="btn-secondary px-2.5 py-1.5 text-xs text-red-600"
                    >
                      Reject
                    </button>
                  )}
                  {listing.listingStatus === "active" && (
                    <button
                      type="button"
                      disabled={busyId === listing._id}
                      onClick={() => act(listing._id, { status: "archived" })}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      Archive
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === listing._id}
                    onClick={() =>
                      act(listing._id, {
                        type: "feature",
                        featured: !listing.featured,
                      })
                    }
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <FaStar aria-hidden="true" />
                    {listing.featured ? "Unfeature" : "Feature"}
                  </button>
                  <Link
                    to={`/listing/${listing._id}`}
                    className="btn-ghost px-2 py-1.5 text-xs"
                    aria-label="Open listing"
                  >
                    <FaExternalLinkAlt aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    disabled={busyId === listing._id}
                    onClick={() => act(listing._id, { type: "delete" })}
                    className="btn-danger px-2 py-1.5 text-xs"
                    aria-label="Delete listing"
                  >
                    <FaTrash aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function ReportsPanel({ setError }) {
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState("new");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await fetch(`/api/admin/reports?${params.toString()}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not load reports");

      setReports(data.reports || []);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, setError]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const runAction = async (report, action) => {
    let note = "";

    if (["hide", "ban", "dismiss"].includes(action)) {
      const answer = window.prompt(
        "Add an optional note for the moderation log:",
        "",
      );
      if (answer === null) return;
      note = answer.trim();
    }

    if (action === "hide" && !window.confirm("Hide this listing from the public feed?")) {
      return;
    }

    if (
      action === "ban" &&
      !window.confirm(
        "Disable the poster's account? They will be signed out and unable to sign in.",
      )
    ) {
      return;
    }

    try {
      setBusyId(report._id);
      setError(null);
      const res = await fetch(`/api/admin/reports/${report._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not update report");
      await loadReports();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="card mt-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Listing reports
        </h2>
        <span className="chip">
          <FaFlag aria-hidden="true" />
          {reports.length} shown
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-slate-100 p-4">
        {REPORT_STATUS_FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setStatusFilter(filter.value)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              statusFilter === filter.value
                ? "bg-brand-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3 p-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-24 rounded-xl" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <p className="p-10 text-center text-sm text-slate-500">
          Nothing in this queue right now.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {reports.map((report) => {
            const listing = report.listingRef;
            const poster = listing?.userRef;
            const resolved = report.status === "resolved";

            return (
              <li key={report._id} className="flex flex-col gap-4 p-4">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {listing?.images?.[0] ? (
                      <img
                        src={listing.images[0]}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {listing?._id ? (
                        <Link
                          to={`/listing/${listing._id}`}
                          className="truncate font-semibold text-slate-900 hover:text-brand-700"
                        >
                          {listing.name || "Listing"}
                        </Link>
                      ) : (
                        <span className="font-semibold text-slate-500">
                          Listing removed
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          REPORT_STATUS_STYLES[report.status] ||
                          "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {report.status}
                      </span>
                      {listing?.listingStatus && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-600">
                          {listing.listingStatus}
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-sm font-medium text-slate-800">
                      {REPORT_REASON_LABELS[report.reason] || report.reason}
                      {report.details ? (
                        <span className="font-normal text-slate-500">
                          {" "}
                          — {report.details}
                        </span>
                      ) : null}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Reported by{" "}
                      {report.reporterRef?.username || "a guest"}
                      {report.reporterRef?.email
                        ? ` (${report.reporterRef.email})`
                        : ""}{" "}
                      · {formatDate(report.createdAt)}
                      {poster?.username
                        ? ` · Poster: ${poster.username} (${poster.status || "active"})`
                        : ""}
                    </p>
                  </div>
                </div>

                {report.actions?.length > 0 && (
                  <ul className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    {report.actions.map((entry, index) => (
                      <li key={`${entry.at}-${index}`}>
                        <span className="font-semibold capitalize text-slate-800">
                          {entry.action}
                        </span>{" "}
                        by {entry.adminName || "Admin"} · {formatDate(entry.at)}
                        {entry.note ? ` — ${entry.note}` : ""}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {!resolved && (
                    <button
                      type="button"
                      disabled={busyId === report._id}
                      onClick={() => runAction(report, "reviewing")}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      Mark reviewing
                    </button>
                  )}
                  {!resolved && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === report._id}
                        onClick={() => runAction(report, "hide")}
                        className="btn-secondary px-2.5 py-1.5 text-xs text-amber-700"
                      >
                        Hide listing
                      </button>
                      <button
                        type="button"
                        disabled={busyId === report._id}
                        onClick={() => runAction(report, "dismiss")}
                        className="btn-secondary px-2.5 py-1.5 text-xs"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        disabled={busyId === report._id}
                        onClick={() => runAction(report, "resolve")}
                        className="btn-primary px-2.5 py-1.5 text-xs"
                      >
                        <FaCheckCircle aria-hidden="true" />
                        Resolve
                      </button>
                      {poster?._id && (
                        <button
                          type="button"
                          disabled={busyId === report._id}
                          onClick={() => runAction(report, "ban")}
                          className="btn-danger px-2.5 py-1.5 text-xs"
                        >
                          <FaBan aria-hidden="true" />
                          Ban poster
                        </button>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function CompaniesPanel({ setError }) {
  const [companies, setCompanies] = useState([]);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadCompanies = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);

      const res = await fetch(`/api/admin/companies?${params.toString()}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not load companies");

      setCompanies(data.companies || []);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, setError]);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const setApproval = async (company, approvalStatus) => {
    let rejectionReason = "";

    if (approvalStatus === "rejected") {
      const answer = window.prompt(
        "Why is this company being rejected? The owner will see this reason.",
        "Please add a complete description and a valid phone number.",
      );
      if (answer === null) return;
      rejectionReason = answer.trim();
    }

    try {
      setBusyId(company._id);
      setError(null);
      const res = await fetch(`/api/admin/companies/${company._id}/approval`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ approvalStatus, rejectionReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not update company");
      await loadCompanies();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="card mt-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
        <h2 className="font-display text-lg font-bold text-slate-900">
          Company approvals
        </h2>
        <span className="chip">
          <FaBuilding aria-hidden="true" />
          {companies.length} shown
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-slate-100 p-4">
        {COMPANY_STATUS_FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setStatusFilter(filter.value)}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              statusFilter === filter.value
                ? "bg-brand-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3 p-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-20 rounded-xl" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <p className="p-10 text-center text-sm text-slate-500">
          No companies in this queue.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {companies.map((company) => (
            <li
              key={company._id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-slate-400">
                {company.logo ? (
                  <img
                    src={company.logo}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <FaBuilding aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-semibold text-slate-900">
                    {company.name}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                      COMPANY_STATUS_STYLES[company.approvalStatus] ||
                      "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {company.approvalStatus}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {[company.city, company.country].filter(Boolean).join(", ") ||
                    "No location"}{" "}
                  · Owner: {company.ownerRef?.username || "unknown"}
                  {company.ownerRef?.email
                    ? ` (${company.ownerRef.email})`
                    : ""}
                </p>
                {company.rejectionReason && (
                  <p className="mt-1 text-xs text-red-600">
                    Reason: {company.rejectionReason}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {company.approvalStatus !== "approved" && (
                  <button
                    type="button"
                    disabled={busyId === company._id}
                    onClick={() => setApproval(company, "approved")}
                    className="btn-primary px-2.5 py-1.5 text-xs"
                  >
                    <FaCheckCircle aria-hidden="true" />
                    Approve
                  </button>
                )}
                {company.approvalStatus !== "rejected" && (
                  <button
                    type="button"
                    disabled={busyId === company._id}
                    onClick={() => setApproval(company, "rejected")}
                    className="btn-secondary px-2.5 py-1.5 text-xs text-red-600"
                  >
                    Reject
                  </button>
                )}
                {company.approvalStatus === "approved" && company.slug && (
                  <Link
                    to={`/company/${company.slug}`}
                    className="btn-ghost px-2 py-1.5 text-xs"
                    aria-label="Open public company page"
                  >
                    <FaExternalLinkAlt aria-hidden="true" />
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Admin() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "listings";

  const setTab = (nextTab) => {
    const params = new URLSearchParams(searchParams);
    if (nextTab === "listings") {
      params.delete("tab");
    } else {
      params.set("tab", nextTab);
    }
    setSearchParams(params, { replace: true });
  };
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    const loadUsers = async () => {
      try {
        const res = await fetch("/api/admin/users", { credentials: "include" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Could not load users");
        if (active) setUsers(data);
      } catch (err) {
        if (active) setError(friendlyErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadUsers();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="marketplace workspace-page courtyard-admin mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="workspace-header flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
            <FaShieldAlt aria-hidden="true" />
            Admin only
          </span>
          <h1 className="buyer-title mt-1">
            Admin dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Moderate listings and manage account roles across the marketplace.
          </p>
        </div>
        <span className="chip">
          <FaUsers aria-hidden="true" />
          {users.length} users
        </span>
      </div>

      <div className="workspace-sections courtyard-admin-queues mt-5" role="group" aria-label="Moderation queues">
        {[
          { key: "listings", label: "Listings", icon: FaClipboardList },
          { key: "reports", label: "Reports", icon: FaFlag },
          { key: "companies", label: "Companies", icon: FaBuilding },
          { key: "providers", label: "Providers", icon: FaTools },
          { key: "users", label: "Users", icon: FaUsers },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === key
                ? "bg-brand-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Icon aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {error && (
        <p
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}

      {tab === "listings" && <ListingsPanel setError={setError} />}
      {tab === "reports" && <ReportsPanel setError={setError} />}
      {tab === "companies" && <CompaniesPanel setError={setError} />}
      {tab === "providers" && <ProviderApprovals />}
      {tab === "users" &&
        (loading ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="skeleton h-20 rounded-2xl" />
            ))}
          </div>
        ) : (
          <UsersPanel users={users} setUsers={setUsers} setError={setError} />
        ))}
    </div>
  );
}
