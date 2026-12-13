import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { formatDate, formatMoney, SUPPORTED_CURRENCIES } from "../utils/format.js";
import { serviceRequestJson, useServiceData } from "../utils/serviceRequests.js";

const api = "/api/tenancy";
const landlordRole = (user) => ["owner", "admin"].includes(user?.role);
const calendarDate = (date) => formatDate(date, undefined, { timeZone: "UTC" });
const inputDate = (date) => date?.slice(0, 10) || "";
const propertyName = (tenancy) => tenancy.listingRef?.name || tenancy.unitLabel || "Rental property";

function TenancyForm({ tenancy, listings = [], onSaved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const currencies = [...new Set([...(tenancy ? [tenancy.currency] : []), ...SUPPORTED_CURRENCIES])];
  const submit = async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    if (tenancy) body.reviewedUpdatedAt = tenancy.updatedAt;
    setSaving(true);
    setError("");
    try {
      const saved = await serviceRequestJson(tenancy ? `${api}/${tenancy._id}` : api, {
        method: tenancy ? "PATCH" : "POST", body,
      });
      onSaved(saved);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="card mt-4 p-5">
      <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
        <legend className="section-title mb-3">{tenancy ? "Edit tenancy" : "New tenancy"}</legend>
        {!tenancy && <>
          <div className="flex flex-col gap-1">
            <label className="field-label" htmlFor="tenancy-listing">Rental property</label>
            <select name="listingId" className="field" id="tenancy-listing" required defaultValue="">
              <option value="" disabled>Choose a rental listing</option>
              {listings.map((listing) => <option value={listing._id} key={listing._id}>{listing.name}</option>)}
            </select>
          </div>
          <label className="flex flex-col gap-1">
            <span className="field-label">Tenant account email</span>
            <input className="field" name="tenantEmail" type="email" required />
          </label>
        </>}
        <label className="flex flex-col gap-1">
          <span className="field-label">Unit (optional)</span>
          <input className="field" name="unitLabel" maxLength={120} defaultValue={tenancy?.unitLabel} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">Monthly rent</span>
          <input className="field" name="rentAmount" type="number" min="0.01" step="0.01" required defaultValue={tenancy?.rentAmount} />
        </label>
        <div className="flex flex-col gap-1">
          <label className="field-label" htmlFor="tenancy-currency">Currency</label>
          <select name="currency" className="field" id="tenancy-currency" defaultValue={tenancy?.currency || "USD"}>
            {currencies.map((currency) => <option key={currency}>{currency}</option>)}
          </select>
        </div>
        <label className="flex flex-col gap-1">
          <span className="field-label">Monthly due day</span>
          <input className="field" name="dueDay" type="number" min="1" max="28" required defaultValue={tenancy?.dueDay || 1} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">Start date</span>
          <input className="field" name="startDate" type="date" required defaultValue={inputDate(tenancy?.startDate)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">End date (optional)</span>
          <input className="field" name="endDate" type="date" defaultValue={inputDate(tenancy?.endDate)} />
        </label>
        {tenancy && <div className="flex flex-col gap-1">
          <label className="field-label" htmlFor="tenancy-status">Tenancy status</label>
          <select name="status" className="field" id="tenancy-status" defaultValue={tenancy.status}>
            <option value="active">Active</option>
            <option value="ended">Ended</option>
          </select>
        </div>}
        {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
        <div className="sm:col-span-2"><button type="submit" className="btn-primary">{saving ? "Saving…" : tenancy ? "Save tenancy" : "Create tenancy"}</button></div>
      </fieldset>
    </form>
  );
}

function ListState({ resource }) {
  if (resource.loading) return <p className="mt-2 text-sm text-slate-600" role="status">Loading…</p>;
  if (!resource.error) return null;
  return <div className="mt-2 space-y-2">
    <p className="text-sm text-red-700" role="alert">{resource.error}</p>
    <button type="button" className="btn-secondary" onClick={resource.reload}>Try again</button>
  </div>;
}

function TenancyList({ resource, title, empty }) {
  const tenancies = resource.data?.tenancies;
  return (
    <section className="mt-6">
      <h2 className="section-title">{title}</h2>
      <ListState resource={resource} />
      {tenancies?.length === 0 && <p className="mt-2 text-sm text-slate-600">{empty}</p>}
      {tenancies?.length > 0 && <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {tenancies.map((tenancy) => (
          <li key={tenancy._id} className="card min-w-0 p-4">
            <Link to={`/tenancies/${tenancy._id}`} className="break-words font-semibold text-brand-700 hover:underline">{propertyName(tenancy)}</Link>
            <p className="mt-1 text-sm text-slate-600 capitalize">{tenancy.status} · {formatMoney(tenancy.rentAmount, tenancy.currency)} / month</p>
          </li>
        ))}
      </ul>}
    </section>
  );
}

function CreateTenancy({ onSaved }) {
  const listings = useServiceData("/api/listing/mine");
  const rentals = listings.data?.listings.filter((listing) => listing.type === "rent");
  return <>
    <ListState resource={listings} />
    {rentals?.length === 0 && <p className="mt-3 text-sm text-slate-600">Create a rental listing before setting up a tenancy.</p>}
    {rentals?.length > 0 && <TenancyForm listings={rentals} onSaved={onSaved} />}
  </>;
}

export function Tenancies() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const owned = useServiceData(api + "/owned");
  const mine = useServiceData(api + "/mine");
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold text-slate-900">Tenancies</h1>
        {landlordRole(user) && <button type="button" className="btn-primary" aria-expanded={creating} onClick={() => setCreating(!creating)}>
          {creating ? "Close tenancy form" : "New tenancy"}
        </button>}
      </div>
      {creating && <CreateTenancy onSaved={(saved) => navigate(`/tenancies/${saved._id}`)} />}
      {(landlordRole(user) || owned.data?.tenancies.length > 0) && <TenancyList resource={owned} title="Properties you rent out" empty="You haven’t created a tenancy yet." />}
      <TenancyList resource={mine} title="Properties you rent" empty="You don’t have any tenancies yet." />
    </div>
  );
}

function TenancyDocuments({ tenancy, canManage, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(null);
  const endpoint = `${api}/${tenancy._id}/documents`;

  const share = async (event) => {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not share the document");
      onChanged("Document shared.");
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id) => {
    setBusy(true);
    setError("");
    try {
      await serviceRequestJson(`${endpoint}/${id}`, { method: "DELETE" });
      onChanged("Document removed.");
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  };

  return <section className="card mt-5 p-5">
    <h2 className="section-title">Shared documents</h2>
    {tenancy.documents.length === 0 && <p className="mt-2 text-sm text-slate-600">No documents have been shared yet.</p>}
    {tenancy.documents.length > 0 && <ul className="mt-3 divide-y divide-slate-200">
      {tenancy.documents.map((document) => (
        <li key={document._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div className="min-w-0">
            <p className="break-words font-medium text-slate-800">{document.name}</p>
            {!document.available && <p className="text-sm text-slate-500">{canManage ? "Upload a private copy to share this file." : "This file is unavailable."}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {document.available && <a className="btn-secondary" aria-label={`Download ${document.name}`} href={`${endpoint}/${document._id}`}>Download</a>}
            {canManage && (confirming === document._id ? <>
              <button type="button" className="btn-danger" disabled={busy} onClick={() => remove(document._id)}>Confirm removal</button>
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => setConfirming(null)}>Cancel</button>
            </> : <button type="button" className="btn-danger" aria-label={`Remove ${document.name}`} disabled={busy} onClick={() => setConfirming(document._id)}>Remove</button>)}
          </div>
        </li>
      ))}
    </ul>}
    {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
    {canManage && <form onSubmit={share} className="mt-4 border-t border-slate-200 pt-4">
      <fieldset className="space-y-3" disabled={busy}>
        <legend className="font-semibold text-slate-900">Share a document</legend>
        <label className="flex flex-col gap-1"><span className="field-label">Document name (optional)</span><input className="field" name="name" maxLength={160} /></label>
        <label className="flex flex-col gap-1"><span className="field-label">Choose document</span><input type="file" className="field" name="document" accept=".pdf,.png,.jpg,.jpeg" required /></label>
        <p className="text-xs text-slate-600">PDF, PNG, or JPG up to 5 MB. The tenant can download files shared here.</p>
        <button type="submit" className="btn-primary">Share document</button>
      </fieldset>
    </form>}
  </section>;
}

export function TenancyDetail() {
  const { id } = useParams();
  const { user } = useUser();
  const resource = useServiceData(`${api}/${encodeURIComponent(id)}`);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const tenancy = resource.data;
  const canManage = user?.role === "admin" || (user?.role === "owner" && tenancy?.ownerRef?._id === user._id);
  const changed = (message) => {
    setNotice(message);
    resource.reload();
  };
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link to="/tenancies" className="text-sm font-semibold text-brand-700 hover:underline">All tenancies</Link>
      {notice && <p className="mt-3 text-sm text-brand-700" role="status">{notice}</p>}
      <ListState resource={resource} />
      {tenancy && <>
        <section className="card mt-4 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="break-words font-display text-3xl font-extrabold text-slate-900">{propertyName(tenancy)}</h1>
            <span className="chip capitalize">{tenancy.status}</span>
          </div>
          {tenancy.listingRef?.address && <p className="mt-2 text-sm text-slate-600">{tenancy.listingRef.address}</p>}
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            {[
              ["Unit", tenancy.unitLabel],
              ["Landlord", tenancy.ownerRef?.username],
              ["Tenant", tenancy.tenantRef?.username],
              ["Monthly rent", formatMoney(tenancy.rentAmount, tenancy.currency)],
              ["Monthly due day", tenancy.dueDay],
              ["Start date", calendarDate(tenancy.startDate)],
              ["End date", tenancy.endDate && calendarDate(tenancy.endDate)],
              ["Next rent due", tenancy.nextRentDue && calendarDate(tenancy.nextRentDue)],
            ].filter(([, value]) => value).map(([label, value]) => <div key={label}>
              <dt className="font-semibold text-slate-800">{label}</dt><dd className="mt-1 text-slate-600">{value}</dd>
            </div>)}
          </dl>
          {canManage && <button type="button" className="btn-secondary mt-4" aria-expanded={editing} onClick={() => setEditing(!editing)}>
            {editing ? "Close editor" : "Edit tenancy"}
          </button>}
        </section>
        {editing && canManage && <TenancyForm tenancy={tenancy} onSaved={() => {
          setEditing(false);
          changed("Tenancy saved.");
        }} />}
        <TenancyDocuments tenancy={tenancy} canManage={canManage} onChanged={changed} />
      </>}
    </div>
  );
}
