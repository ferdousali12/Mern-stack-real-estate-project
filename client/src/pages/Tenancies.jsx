import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { formatDate, formatMoney, SUPPORTED_CURRENCIES } from "../utils/format.js";
import { serviceRequestJson, useServiceData } from "../utils/serviceRequests.js";

const api = "/api/tenancy";
const maxDocumentBytes = 5 * 1024 * 1024;

function TenancyStatus({ status }) {
  const active = status === "active";
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${active ? "bg-emerald-100 text-emerald-950" : "bg-stone-100 text-stone-800"}`}>
      {active ? "Active" : "Ended"}
    </span>
  );
}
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
    <form onSubmit={submit} id={tenancy ? "edit-tenancy" : "new-tenancy"} className="card mt-4 p-4 sm:p-6">
      <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
        <legend className="market-section-title mb-3">{tenancy ? "Edit tenancy" : "New tenancy"}</legend>
        {!tenancy && <>
          <div className="flex flex-col gap-1">
            <label className="field-label" htmlFor="tenancy-listing">Rental property</label>
            <select name="listingId" className="field min-h-11 min-w-0 text-base" id="tenancy-listing" required defaultValue="">
              <option value="" disabled>Choose a rental listing</option>
              {listings.map((listing) => <option value={listing._id} key={listing._id}>{listing.name}</option>)}
            </select>
          </div>
          <label className="flex flex-col gap-1">
            <span className="field-label">Tenant account email</span>
            <input className="field min-h-11 min-w-0 text-base" name="tenantEmail" type="email" required />
            <span className="market-muted text-xs">Use the email on your tenant’s Aashiana account.</span>
          </label>
        </>}
        <label className="flex flex-col gap-1">
          <span className="field-label">Unit (optional)</span>
          <input className="field min-h-11 min-w-0 text-base" name="unitLabel" maxLength={120} defaultValue={tenancy?.unitLabel} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">Monthly rent</span>
          <input className="field min-h-11 min-w-0 text-base" name="rentAmount" type="number" min="0.01" step="0.01" required defaultValue={tenancy?.rentAmount} />
        </label>
        <div className="flex flex-col gap-1">
          <label className="field-label" htmlFor="tenancy-currency">Currency</label>
          <select name="currency" className="field min-h-11 min-w-0 text-base" id="tenancy-currency" defaultValue={tenancy?.currency || "USD"}>
            {currencies.map((currency) => <option key={currency}>{currency}</option>)}
          </select>
        </div>
        <label className="flex flex-col gap-1">
          <span className="field-label">Monthly due day</span>
          <input className="field min-h-11 min-w-0 text-base" name="dueDay" type="number" min="1" max="28" required defaultValue={tenancy?.dueDay || 1} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">Start date</span>
          <input className="field min-h-11 min-w-0 text-base" name="startDate" type="date" required defaultValue={inputDate(tenancy?.startDate)} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">End date (optional)</span>
          <input className="field min-h-11 min-w-0 text-base" name="endDate" type="date" defaultValue={inputDate(tenancy?.endDate)} />
        </label>
        {tenancy && <div className="flex flex-col gap-1">
          <label className="field-label" htmlFor="tenancy-status">Tenancy status</label>
          <select name="status" className="field min-h-11 min-w-0 text-base" id="tenancy-status" defaultValue={tenancy.status}>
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
  if (resource.loading) return <p className="mt-2 text-sm market-muted" role="status">Loading…</p>;
  if (!resource.error) return null;
  return <div className="mt-2 space-y-2">
    <p className="text-sm text-red-700" role="alert">{resource.error}</p>
    <button type="button" className="btn-secondary" onClick={resource.reload}>Try again</button>
  </div>;
}

function TenancyList({ resource, id, title, description, empty }) {
  const tenancies = resource.data?.tenancies;
  return (
    <section aria-labelledby={id} className="mt-6">
      <h2 id={id} className="market-section-title scroll-mt-24">{title}</h2>
      <p className="market-muted mt-2 text-sm">{description}</p>
      <ListState resource={resource} />
      {tenancies?.length === 0 && <p className="mt-2 text-sm market-muted">{empty}</p>}
      {tenancies?.length > 0 && <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {tenancies.map((tenancy) => (
          <li key={tenancy._id} className="card min-w-0 p-4">
            <Link to={`/tenancies/${tenancy._id}`} className="block break-words font-serif text-lg font-bold text-[var(--courtyard-green)] hover:underline">{propertyName(tenancy)}</Link>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <TenancyStatus status={tenancy.status} />
              <p className="market-muted text-sm">{formatMoney(tenancy.rentAmount, tenancy.currency)} / month</p>
            </div>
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
    {rentals?.length === 0 && <div className="card mt-4 space-y-3 p-4">
      <p className="market-muted text-sm">Create a rental listing before setting up a tenancy.</p>
      <Link to="/create-listing" className="btn-secondary">Create rental listing</Link>
    </div>}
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
    <div className="marketplace workspace-page courtyard-tenancies mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 workspace-header">
        <div>
          <h1 className="market-section-title">Tenancies</h1>
          <p className="market-muted mt-2 text-sm">Find rent terms and privately shared documents for each property.</p>
        </div>
        {landlordRole(user) && <button type="button" className="btn-primary" aria-expanded={creating} onClick={() => setCreating(!creating)}>
          {creating ? "Close tenancy form" : "New tenancy"}
        </button>}
      </header>
      <nav className="workspace-sections mt-4" aria-label="Tenancy sections">
        {(landlordRole(user) || owned.data?.tenancies.length > 0) && <a href="#managed-tenancies">Properties you rent out</a>}
        <a href="#rented-tenancies">Properties you rent</a>
      </nav>
      {creating && <CreateTenancy onSaved={(saved) => navigate(`/tenancies/${saved._id}`, { state: { createdTenancyId: saved._id } })} />}
      {(landlordRole(user) || owned.data?.tenancies.length > 0) && (
        <TenancyList resource={owned} id="managed-tenancies" title="Properties you rent out"
          description="Open a tenancy to manage rent terms or share files with your tenant."
          empty="Choose New tenancy to add a tenant to one of your rental properties." />
      )}
      <TenancyList resource={mine} id="rented-tenancies" title="Properties you rent"
        description="Open a tenancy to check your next rent due date or download a shared file."
        empty="Your tenancy will appear here when your landlord adds your account." />
    </div>
  );
}

function TenancyDocuments({ tenancy, canManage, onChanged }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(null);
  const endpoint = `${api}/${tenancy._id}/documents`;

  const share = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    if (body.get("document")?.size > maxDocumentBytes) {
      setError("Choose a PDF, PNG, or JPG file that is 5 MB or smaller.");
      return;
    }
    setBusy("share");
    setError("");
    try {
      const response = await fetch(endpoint, { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not share the document");
      form.reset();
      onChanged("Document shared.");
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };
  const remove = async (id) => {
    setBusy("remove");
    setError("");
    try {
      await serviceRequestJson(`${endpoint}/${id}`, { method: "DELETE" });
      onChanged("Document removed.");
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  };

  return <section id="shared-documents" aria-labelledby="shared-documents-title" className="card mt-5 scroll-mt-24 p-4 sm:p-6">
    <h2 id="shared-documents-title" className="market-section-title">Shared documents</h2>
    <p className="market-muted mt-2 text-sm">{canManage
      ? "Share files privately with the tenant. They can download files even after the tenancy ends."
      : "Choose Download next to a file. Shared files remain available after the tenancy ends unless your landlord removes them."}</p>
    {tenancy.documents.length === 0 && <p className="mt-2 text-sm market-muted">No documents have been shared yet.</p>}
    {tenancy.documents.length > 0 && <ul className="mt-3 divide-y divide-[var(--courtyard-border)]">
      {tenancy.documents.map((document) => (
        <li key={document._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div className="min-w-0">
            <p className="break-words font-medium text-slate-800">{document.name}</p>
            {!document.available && <p className="text-sm text-slate-500">{canManage ? "Upload a private copy to share this file." : "This file is unavailable."}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {document.available && <a className="btn-secondary" aria-label={`Download ${document.name}`} href={`${endpoint}/${document._id}`}>Download</a>}
            {canManage && (confirming === document._id ? <>
              <p className="w-full text-sm">Remove this file from the tenancy? The tenant will lose access.</p>
              <button type="button" className="btn-danger" disabled={Boolean(busy)} onClick={() => remove(document._id)}>Confirm removal</button>
              <button type="button" className="btn-secondary" disabled={Boolean(busy)} onClick={() => setConfirming(null)}>Cancel</button>
            </> : <button type="button" className="btn-danger" aria-label={`Remove ${document.name}`} disabled={Boolean(busy)} onClick={() => setConfirming(document._id)}>Remove</button>)}
          </div>
        </li>
      ))}
    </ul>}
    {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
    {canManage && <form onSubmit={share} id="share-document" className="mt-4 scroll-mt-24 border-t border-[var(--courtyard-border)] pt-4">
      <fieldset className="space-y-3" disabled={Boolean(busy)}>
        <legend className="font-semibold text-slate-900">Share a document</legend>
        <label className="flex flex-col gap-1"><span className="field-label">Document name (optional)</span><input className="field min-h-11 min-w-0 text-base" name="name" maxLength={160} /></label>
        <label className="flex flex-col gap-1"><span className="field-label">Choose document</span><input type="file" className="field min-h-11 min-w-0 text-base" name="document" accept=".pdf,.png,.jpg,.jpeg" aria-describedby="tenancy-file-help" required /></label>
        <p id="tenancy-file-help" className="market-muted text-xs">PDF, PNG, or JPG, up to 5 MB per file.</p>
        <button type="submit" className="btn-primary">{busy === "share" ? "Sharing…" : "Share document"}</button>
      </fieldset>
    </form>}
  </section>;
}

export function TenancyDetail() {
  const { id } = useParams();
  const { state } = useLocation();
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
    <div className="marketplace workspace-page courtyard-tenancies mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link to="/tenancies" className="listing-back">Back to tenancies</Link>
      {(notice || state?.createdTenancyId === id) && (
        <p className="mt-3 rounded-lg bg-emerald-100 p-3 text-sm text-emerald-950" role="status">
          {notice || "Tenancy created. You can now share documents with the tenant."}
        </p>
      )}
      <ListState resource={resource} />
      {tenancy && <>
        <section className="mt-4 workspace-header">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="market-section-title min-w-0 break-words">{propertyName(tenancy)}</h1>
            <TenancyStatus status={tenancy.status} />
          </div>
          {tenancy.listingRef?.address && <p className="mt-2 text-sm market-muted">{tenancy.listingRef.address}</p>}
          <dl className="courtyard-tenancy-terms mt-4 grid gap-3 text-sm sm:grid-cols-2">
            {[
              ["Unit", tenancy.unitLabel],
              ["Landlord", tenancy.ownerRef?.username],
              ["Tenant", tenancy.tenantRef?.username],
              ["Monthly rent", formatMoney(tenancy.rentAmount, tenancy.currency)],
              ["Monthly due day", tenancy.dueDay && `Day ${tenancy.dueDay} of each month`],
              ["Start date", calendarDate(tenancy.startDate)],
              ["End date", tenancy.endDate && calendarDate(tenancy.endDate)],
              ["Next rent due", tenancy.nextRentDue && calendarDate(tenancy.nextRentDue)],
            ].filter(([, value]) => value).map(([label, value]) => <div key={label}>
              <dt className="market-muted">{label}</dt><dd className="mt-1 break-words font-semibold">{value}</dd>
            </div>)}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {canManage && <button type="button" className="btn-secondary" aria-expanded={editing}
              aria-controls={editing ? "edit-tenancy" : undefined} onClick={() => setEditing(!editing)}>
              {editing ? "Close editor" : "Edit tenancy"}
            </button>}
            <a href={canManage ? "#share-document" : "#shared-documents"} className="btn-primary">
              {canManage ? "Share a document" : "View shared documents"}
            </a>
          </div>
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
