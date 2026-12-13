import { useState } from "react";
import { friendlyErrorMessage } from "../utils/errors.js";
import { formatMoney } from "../utils/format.js";
import { PROVIDER_CATEGORIES } from "../utils/providerCategories.js";
import { REQUEST_STATUS, serviceRequestJson, useServiceData } from "../utils/serviceRequests.js";

const endpoint = "/api/service-requests";

function RequestForm({ onCreated }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setSubmitting(true);
    setError("");
    try {
      await serviceRequestJson(endpoint, { method: "POST", body });
      onCreated();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <form onSubmit={submit} className="card mt-5 p-5 sm:p-6">
      <fieldset className="grid gap-4 sm:grid-cols-2" disabled={submitting}>
        <legend className="section-title mb-3">New service request</legend>
        <label className="flex flex-col gap-1">
          <span className="field-label">Request title</span>
          <input className="field" name="title" maxLength={160} required />
        </label>
        <div className="flex flex-col gap-1">
          <label className="field-label" htmlFor="request-category">Service category</label>
          <select className="field" id="request-category" name="category" required defaultValue="">
            <option value="" disabled>Choose a category</option>
            {Object.entries(PROVIDER_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="field-label">Describe the work</span>
          <textarea className="field" name="description" rows={4} maxLength={4000} required aria-describedby="request-description-help" />
        </label>
        <p id="request-description-help" className="-mt-2 text-xs text-slate-600 sm:col-span-2">Leave contact information and the exact address out of this description.</p>
        <label className="flex flex-col gap-1">
          <span className="field-label">City</span>
          <input className="field" name="city" maxLength={120} required autoComplete="address-level2" />
        </label>
        <div className="flex flex-col gap-1">
          <label className="field-label" htmlFor="request-urgency">Urgency</label>
          <select className="field" id="request-urgency" name="urgency" defaultValue="medium">
            <option value="low">Flexible</option>
            <option value="medium">Normal</option>
            <option value="high">Urgent</option>
          </select>
        </div>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="field-label">Exact address (optional)</span>
          <input className="field" name="address" maxLength={400} autoComplete="street-address" aria-describedby="request-address-help" />
        </label>
        <p id="request-address-help" className="-mt-2 text-xs text-slate-600 sm:col-span-2">Shared with the provider you assign.</p>
        {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
        <div className="sm:col-span-2"><button className="btn-primary" type="submit">{submitting ? "Submitting…" : "Submit request"}</button></div>
      </fieldset>
    </form>
  );
}

function ReviewForm({ requestId, onSaved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setError("");
    try {
      await serviceRequestJson(`${endpoint}/${requestId}/review`, { method: "POST", body });
      onSaved();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <details className="mt-4 border-t border-slate-100 pt-3">
      <summary className="cursor-pointer text-sm font-semibold text-brand-700">Leave a review</summary>
      <form className="mt-3" onSubmit={submit}>
        <fieldset className="space-y-3" disabled={saving}>
          <div className="flex max-w-xs flex-col gap-1">
            <label className="field-label" htmlFor={`rating-${requestId}`}>Rating</label>
            <select className="field" id={`rating-${requestId}`} name="rating" required defaultValue="">
              <option value="" disabled>Select a rating</option>
              {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} {rating === 1 ? "star" : "stars"}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="field-label" htmlFor={`review-${requestId}`}>Feedback (optional)</label>
            <textarea className="field" id={`review-${requestId}`} name="comment" maxLength={2000} rows={3} />
            <p className="text-xs text-slate-600">Your feedback is shared with the provider. Your rating contributes to their public score.</p>
          </div>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <button type="submit" className="btn-primary">{saving ? "Submitting…" : "Submit review"}</button>
        </fieldset>
      </form>
    </details>
  );
}

export function ServiceRequests() {
  const requests = useServiceData(endpoint + "/mine");
  const [showForm, setShowForm] = useState(false);
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const accept = async () => {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await serviceRequestJson(`${endpoint}/${choice.request._id}/quotes/${choice.quote._id}/accept`, {
        method: "POST", body: { reviewedUpdatedAt: choice.quote.updatedAt },
      });
      setNotice("Quote accepted. Your provider is assigned.");
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setChoice(null);
      setBusy(false);
      requests.reload();
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold text-slate-900">My service requests</h1>
        <button type="button" className="btn-primary" aria-expanded={showForm} onClick={() => setShowForm(!showForm)}>
          {showForm ? "Close request form" : "New request"}
        </button>
      </div>
      {showForm && <RequestForm onCreated={() => {
        setShowForm(false);
        setNotice("Service request submitted.");
        requests.reload();
      }} />}
      {notice && <p className="mt-4 text-sm text-brand-700" role="status">{notice}</p>}
      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}
      {requests.loading && <p className="mt-5 text-sm text-slate-600" role="status">Loading requests…</p>}
      {requests.error && <div className="mt-5"><p className="text-sm text-red-700" role="alert">{requests.error}</p><button type="button" className="btn-secondary mt-2" onClick={requests.reload}>Try again</button></div>}
      {requests.data?.requests.length === 0 && <p className="card mt-5 p-5 text-sm text-slate-600">You haven’t submitted a service request yet.</p>}
      <div className="mt-5 space-y-4">
        {requests.data?.requests.map((request) => (
          <article key={request._id} className="card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-title break-words">{request.title}</h2>
              <span className="chip">{REQUEST_STATUS[request.status]}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{[PROVIDER_CATEGORIES[request.category], request.city].filter(Boolean).join(" · ")}</p>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-700">{request.description}</p>
            {request.assignedProviderRef && <p className="mt-3 text-sm font-semibold text-brand-700">
              Assigned provider · {request.quotes.find((quote) => quote.status === "accepted")?.provider?.businessName || request.assignedProviderRef.username}
            </p>}
            <h3 className="mt-4 font-semibold text-slate-900">Quotes</h3>
            {request.quotes.length === 0 && <p className="mt-1 text-sm text-slate-600">No quotes yet.</p>}
            <ul className="mt-2 space-y-2">
              {request.quotes.map((quote) => {
                const name = quote.provider?.businessName || quote.provider?.username || "Service provider";
                const amount = formatMoney(quote.amount, quote.currency);
                return (
                  <li key={quote._id} className="rounded-xl border border-slate-200 p-3">
                    <p className="font-semibold text-slate-900">{name} · {amount}</p>
                    {quote.message && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-600">{quote.message}</p>}
                    {quote.status === "accepted" && <p className="mt-1 text-sm text-brand-700">Accepted</p>}
                    {quote.status === "pending" && !quote.available && <p className="mt-1 text-sm text-slate-600">Provider unavailable</p>}
                    {["open", "quoted"].includes(request.status) && quote.available && (
                      choice?.quote._id === quote._id ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <p className="w-full text-sm text-slate-700">Assign {name} for {amount}?</p>
                          <button type="button" className="btn-primary" disabled={busy} onClick={accept}>Confirm quote</button>
                          <button type="button" className="btn-secondary" disabled={busy} onClick={() => setChoice(null)}>Cancel</button>
                        </div>
                      ) : <button type="button" className="btn-secondary mt-2" disabled={busy} onClick={() => setChoice({ request, quote })}>Accept quote</button>
                    )}
                  </li>
                );
              })}
            </ul>
            {request.status === "done" && (
              request.review ? (
                <section className="mt-4 border-t border-slate-100 pt-3">
                  <h3 className="font-semibold text-slate-900">Your review</h3>
                  <p className="mt-1 text-sm text-slate-700">{request.review.rating} out of 5 stars</p>
                  {request.review.comment && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{request.review.comment}</p>}
                </section>
              ) : request.assignedProviderRef && (
                <ReviewForm requestId={request._id} onSaved={() => {
                  setError("");
                  setNotice("Review submitted.");
                  requests.reload();
                }} />
              )
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
