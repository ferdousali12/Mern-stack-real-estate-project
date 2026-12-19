import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { friendlyErrorMessage } from "../utils/errors.js";
import { providerCategoryLabels } from "../utils/providerCategories.js";

export function ProviderApprovals() {
  const [status, setStatus] = useState("pending");
  const [revision, setRevision] = useState(0);
  const [queue, setQueue] = useState(null);
  const [saving, setSaving] = useState(false);
  const [rejectingId, setRejectingId] = useState(null);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const loaded = queue?.status === status && queue.revision === revision;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/admin/providers?status=${status}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load provider approvals");
        if (!controller.signal.aborted) setQueue({ status, revision, providers: data.providers });
      } catch (err) {
        if (!controller.signal.aborted) {
          setQueue({ status, revision, error: friendlyErrorMessage(err) });
        }
      }
    }
    load();
    return () => controller.abort();
  }, [status, revision]);

  const decide = async (provider, approvalStatus) => {
    if (approvalStatus === "rejected" && !reason.trim()) {
      setError("Enter a reason the provider can use to revise the profile.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/providers/${provider._id}/approval`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approvalStatus,
          rejectionReason: approvalStatus === "rejected" ? reason.trim() : undefined,
          reviewedUpdatedAt: provider.updatedAt,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) setRevision((current) => current + 1);
        throw new Error(data.message || "Could not update this provider");
      }
      setRejectingId(null);
      setReason("");
      setNotice(approvalStatus === "approved" ? "Provider approved." : "Provider rejected.");
      setRevision((current) => current + 1);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mt-6">
      <h2 className="section-title">Provider approvals</h2>
      <label className="mt-3 flex max-w-xs flex-col gap-1.5">
        <span className="field-label">Approval status</span>
        <select className="field" disabled={saving} value={status} onChange={(event) => {
          setStatus(event.target.value);
          setRejectingId(null);
          setReason("");
          setError("");
          setNotice("");
        }}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">All statuses</option>
        </select>
      </label>
      {notice && <p className="mt-3 text-sm text-brand-700" role="status">{notice}</p>}
      {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
      {!loaded && <p className="mt-4 text-sm text-slate-500" role="status">Loading provider approvals…</p>}
      {loaded && queue.error && (
        <div className="mt-4">
          <p className="text-sm text-red-700" role="alert">{queue.error}</p>
          <button type="button" className="btn-secondary mt-2" onClick={() => setRevision((current) => current + 1)}>Try again</button>
        </div>
      )}
      {loaded && queue.providers?.length === 0 && <p className="card mt-4 p-5 text-sm text-slate-600">No providers in this queue.</p>}
      {loaded && queue.providers?.length > 0 && (
        <ul className="mt-4 space-y-3">
          {queue.providers.map((provider) => (
            <li key={provider._id} className="card p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="break-words font-display text-lg font-bold text-slate-900">{provider.businessName}</h3>
                <span className="chip capitalize">{provider.approvalStatus}</span>
              </div>
              <p className="mt-1 break-words text-sm text-slate-600">{provider.userRef?.email || "Account unavailable"}</p>
              <p className="mt-2 break-words text-sm text-slate-700">{providerCategoryLabels(provider.categories)}</p>
              {provider.serviceAreas?.length > 0 && <p className="mt-1 break-words text-sm text-slate-700">Areas: {provider.serviceAreas.join(", ")}</p>}
              {provider.neighborhoods?.length > 0 && <p className="mt-1 break-words text-sm text-slate-700">Neighborhoods: {provider.neighborhoods.join(", ")}</p>}
              {provider.workOffered && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">Work offered: {provider.workOffered}</p>}
              {typeof provider.acceptsUrgentCalls === "boolean" && (
                <p className="mt-1 text-sm text-slate-700">{provider.acceptsUrgentCalls ? "Accepts urgent calls" : "Scheduled work only"}</p>
              )}
              {provider.phone && <p className="mt-1 text-sm text-slate-700">Public phone: {provider.phone}</p>}
              {provider.bio && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{provider.bio}</p>}
              {provider.rejectionReason && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-red-700">Reason: {provider.rejectionReason}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {provider.approvalStatus !== "approved" && <button type="button" className="btn-primary" disabled={saving} onClick={() => decide(provider, "approved")}>Approve</button>}
                {provider.approvalStatus !== "rejected" && rejectingId !== provider._id && (
                  <button type="button" className="btn-danger" disabled={saving} onClick={() => {
                    setRejectingId(provider._id);
                    setReason("");
                  }}>Reject</button>
                )}
                {provider.approvalStatus === "approved" && <Link to={`/providers/${provider._id}`} className="btn-secondary">View public profile</Link>}
              </div>
              {rejectingId === provider._id && (
                <form className="mt-3 space-y-2" onSubmit={(event) => {
                  event.preventDefault();
                  decide(provider, "rejected");
                }}>
                  <label className="flex flex-col gap-1.5">
                    <span className="field-label">Reason for rejection</span>
                    <textarea className="field" required maxLength={1000} rows={2} disabled={saving} value={reason} onChange={(event) => setReason(event.target.value)} />
                  </label>
                  <button type="submit" className="btn-danger" disabled={saving}>Confirm rejection</button>
                  <button type="button" className="btn-ghost" disabled={saving} onClick={() => setRejectingId(null)}>Cancel</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
