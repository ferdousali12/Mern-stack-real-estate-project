import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaArrowLeft,
  FaEnvelope,
  FaInbox,
  FaPhone,
  FaSearch,
  FaUserCheck,
  FaWhatsapp,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { formatDate } from "../utils/format.js";

const STATUS_FILTERS = [
  { value: "", label: "All" },
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "closed", label: "Closed" },
];

const STATUS_STYLES = {
  new: "bg-brand-50 text-brand-700",
  contacted: "bg-amber-50 text-amber-700",
  closed: "bg-slate-100 text-slate-600",
};

const whatsappLink = (phone) =>
  `https://wa.me/${String(phone || "").replace(/[^\d]/g, "")}`;

export function Inbox() {
  const { user } = useUser();
  const [inquiries, setInquiries] = useState([]);
  const [selected, setSelected] = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState(null);
  const [company, setCompany] = useState(null);
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    let active = true;

    const loadCompany = async () => {
      try {
        const res = await fetch("/api/company/me", { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json();
        if (active) setCompany(data || null);
      } catch {
        // Non-company accounts simply have no assignment controls.
      }
    };

    loadCompany();

    return () => {
      active = false;
    };
  }, []);

  const loadInquiries = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/inquiry?${params.toString()}`, {
        credentials: "include",
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.message || "Could not load inquiries");

      setInquiries(data.inquiries || []);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = setTimeout(loadInquiries, 250);
    return () => clearTimeout(timer);
  }, [loadInquiries]);

  const openInquiry = async (inquiry) => {
    try {
      setDetailLoading(true);
      setError(null);
      const res = await fetch(`/api/inquiry/${inquiry._id}`, {
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not open inquiry");
      setSelected(data);
      setInquiries((current) =>
        current.map((item) =>
          item._id === data._id ? { ...item, isRead: true } : item,
        ),
      );
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (status) => {
    if (!selected) return;

    try {
      const res = await fetch(`/api/inquiry/${selected._id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not update inquiry");

      setSelected(data);
      setInquiries((current) =>
        current.map((item) => (item._id === data._id ? data : item)),
      );
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const assignInquiry = async (assignedTo) => {
    if (!selected) return;

    try {
      setAssigning(true);
      setError(null);
      const res = await fetch(`/api/inquiry/${selected._id}/assign`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ assignedTo: assignedTo || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not assign inquiry");

      setSelected(data);
      setInquiries((current) =>
        current.map((item) =>
          item._id === data._id
            ? { ...item, assignedTo: data.assignedTo }
            : item,
        ),
      );
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  const canAssign = Boolean(company?.isManager);
  const teamMembers = company?.members || [];

  const unreadCount = useMemo(
    () => inquiries.filter((inquiry) => !inquiry.isRead).length,
    [inquiries],
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
            <FaInbox aria-hidden="true" />
            {user?.role === "admin" ? "Admin inbox" : "Your inbox"}
          </span>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            Inquiries
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Follow up with buyers who contacted you about your listings.
          </p>
        </div>
        <span className="chip">
          <FaEnvelope aria-hidden="true" />
          {unreadCount} unread
        </span>
      </div>

      {error && (
        <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 p-4">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 focus-within:bg-white">
              <FaSearch className="text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, phone, or email…"
                aria-label="Search inquiries"
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
              />
            </label>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((filter) => (
                <button
                  key={filter.value || "all"}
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
          </div>

          <ul className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto">
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <li key={index} className="space-y-2 p-4">
                  <div className="skeleton h-4 w-2/3" />
                  <div className="skeleton h-3 w-1/2" />
                </li>
              ))
            ) : inquiries.length === 0 ? (
              <li className="px-5 py-12 text-center text-sm text-slate-500">
                No inquiries yet.
              </li>
            ) : (
              inquiries.map((inquiry) => (
                <li key={inquiry._id}>
                  <button
                    type="button"
                    onClick={() => openInquiry(inquiry)}
                    className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      selected?._id === inquiry._id ? "bg-brand-50/60" : ""
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-semibold text-slate-900">
                        {!inquiry.isRead && (
                          <span
                            className="h-2 w-2 rounded-full bg-brand-600"
                            aria-label="Unread"
                          />
                        )}
                        {inquiry.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          STATUS_STYLES[inquiry.status] || STATUS_STYLES.new
                        }`}
                      >
                        {inquiry.status}
                      </span>
                    </span>
                    <span className="truncate text-sm text-slate-500">
                      {inquiry.listingRef?.name || "Listing"}
                    </span>
                    <span className="text-xs text-slate-400">
                      {inquiry.assignedTo?.username
                        ? `Assigned to ${inquiry.assignedTo.username}`
                        : "Unassigned"}{" "}
                      · {inquiry.phone} · {formatDate(inquiry.createdAt)}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="card min-h-[420px] p-5 sm:p-6">
          {detailLoading ? (
            <div className="space-y-3">
              <div className="skeleton h-6 w-1/3" />
              <div className="skeleton h-4 w-1/2" />
              <div className="skeleton h-24 w-full" />
            </div>
          ) : !selected ? (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                <FaInbox className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
                Select an inquiry
              </h2>
              <p className="mt-1 max-w-xs text-sm text-slate-500">
                Pick a message on the left to see the details, call the buyer, or
                update its status.
              </p>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {selected.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {formatDate(selected.createdAt)}
                  </p>
                </div>
                <select
                  value={selected.status}
                  onChange={(event) => updateStatus(event.target.value)}
                  className={`field w-auto py-1.5 text-xs font-semibold capitalize ${
                    STATUS_STYLES[selected.status] || ""
                  }`}
                  aria-label="Inquiry status"
                >
                  {STATUS_FILTERS.filter((filter) => filter.value).map(
                    (filter) => (
                      <option key={filter.value} value={filter.value}>
                        {filter.label}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <a href={`tel:${selected.phone}`} className="btn-primary px-3 py-2 text-sm">
                  <FaPhone aria-hidden="true" />
                  Call
                </a>
                <a
                  href={whatsappLink(selected.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary px-3 py-2 text-sm text-brand-700"
                >
                  <FaWhatsapp aria-hidden="true" />
                  WhatsApp
                </a>
                {selected.email && (
                  <a
                    href={`mailto:${selected.email}`}
                    className="btn-secondary px-3 py-2 text-sm"
                  >
                    <FaEnvelope aria-hidden="true" />
                    Email
                  </a>
                )}
              </div>

              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <FaUserCheck aria-hidden="true" />
                  Assigned to
                </p>

                {canAssign ? (
                  <select
                    value={selected.assignedTo?._id || ""}
                    onChange={(event) => assignInquiry(event.target.value)}
                    disabled={assigning}
                    aria-label="Assign inquiry"
                    className="field mt-2 w-full max-w-xs py-1.5 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {teamMembers.map((member) => (
                      <option key={member._id} value={member._id}>
                        {member.username}
                        {member.memberRole === "owner"
                          ? " (owner)"
                          : member.memberRole === "manager"
                            ? " (manager)"
                            : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {selected.assignedTo?.username || "Unassigned"}
                  </p>
                )}

                <p className="mt-1 text-xs text-slate-500">
                  {canAssign
                    ? "You can hand this lead to one team member at a time. Every change is logged."
                    : "Only the owner or a manager can change the assignee."}
                </p>

                {selected.assignmentLog?.length > 0 && (
                  <ul className="mt-3 space-y-1.5 border-t border-slate-200 pt-3 text-xs text-slate-600">
                    {selected.assignmentLog.map((entry, index) => (
                      <li key={`${entry.at}-${index}`}>
                        <span className="font-medium text-slate-800">
                          {entry.fromName || "Unassigned"} →{" "}
                          {entry.toName || "Unassigned"}
                        </span>{" "}
                        by {entry.byName || "Manager"} ·{" "}
                        {formatDate(entry.at)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Phone</dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {selected.phone}
                  </dd>
                </div>
                {selected.email && (
                  <div>
                    <dt className="text-xs text-slate-500">Email</dt>
                    <dd className="mt-0.5 break-all font-medium text-slate-800">
                      {selected.email}
                    </dd>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Listing</dt>
                  <dd className="mt-0.5 font-medium text-slate-800">
                    {selected.listingRef?._id ? (
                      <Link
                        to={`/listing/${selected.listingRef._id}`}
                        className="text-brand-700 hover:underline"
                      >
                        {selected.listingRef.name || "View listing"}
                      </Link>
                    ) : (
                      "Listing removed"
                    )}
                  </dd>
                </div>
              </dl>

              {selected.relatedListings?.length > 0 && (
                <div className="mt-4 rounded-xl border border-slate-200 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Also asked about
                  </p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {selected.relatedListings.map((listing) => (
                      <li key={listing._id}>
                        <Link
                          to={`/listing/${listing._id}`}
                          className="text-brand-700 hover:underline"
                        >
                          {listing.name || "View listing"}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Message
                </p>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {selected.message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                className="btn-ghost mt-4 px-0 text-sm text-slate-500"
              >
                <FaArrowLeft aria-hidden="true" />
                Back to inbox
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
