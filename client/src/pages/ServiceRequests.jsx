import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ServiceNextStep, ServiceStatus } from "../components/ServiceProgress.jsx";
import { friendlyErrorMessage } from "../utils/errors.js";
import { PROVIDER_CATEGORIES } from "../utils/providerCategories.js";
import { formatQuoteAmount, serviceRequestJson, useServiceData, useServiceNotificationTarget } from "../utils/serviceRequests.js";

const endpoint = "/api/service-requests";

function customerNextStep(request) {
  if (request.status === "open" || request.status === "quoted") {
    if (request.quotes.some((quote) => quote.available)) {
      return "Compare prices and messages, then accept one quote to assign a provider.";
    }
    if (request.hasMatchingProvider === false) {
      return "No approved provider covers this area for this service right now. Your request is saved and can receive quotes when coverage becomes available.";
    }
    return "Wait for an available quote from a provider.";
  }
  if (request.status === "accepted") return "Your assigned provider will mark the work complete when it’s finished.";
  if (request.status === "done" && !request.review && request.assignedProviderRef) {
    return "Leave a review for your provider.";
  }
  return null;
}

function RequestForm({ onCreated, initialCategory }) {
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
    <form onSubmit={submit} id="new-service-request" className="card mt-5 p-4 sm:p-6">
      <fieldset className="grid gap-4 sm:grid-cols-2" disabled={submitting}>
        <legend className="market-section-title mb-4">New service request</legend>
        <label className="flex flex-col gap-1">
          <span className="field-label">Request title</span>
          <input className="field min-h-11 min-w-0 text-base" name="title" maxLength={160} required />
        </label>
        <div className="flex flex-col gap-1">
          <label className="field-label" htmlFor="request-category">Service category</label>
          <select className="field min-h-11 min-w-0 text-base" id="request-category" name="category" required defaultValue={initialCategory}>
            <option value="" disabled>Choose a category</option>
            {Object.entries(PROVIDER_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="field-label">Describe the work</span>
          <textarea className="field min-h-11 min-w-0 text-base" name="description" rows={4} maxLength={4000} required aria-describedby="request-description-help" />
        </label>
        <p id="request-description-help" className="-mt-2 text-xs text-[var(--courtyard-muted)] sm:col-span-2">Leave contact information and the exact address out of this description.</p>
        <label className="flex flex-col gap-1">
          <span className="field-label">City</span>
          <input className="field min-h-11 min-w-0 text-base" name="city" maxLength={120} required autoComplete="address-level2" />
        </label>
        <div className="flex flex-col gap-1">
          <label className="field-label" htmlFor="request-neighborhood">Neighborhood</label>
          <input className="field min-h-11 min-w-0 text-base" id="request-neighborhood" name="neighborhood" maxLength={100}
            placeholder="e.g. Hayatabad" aria-describedby="request-neighborhood-help" required />
          <p id="request-neighborhood-help" className="market-muted text-xs">Providers see this area. Your exact address is shared only with the assigned provider.</p>
        </div>
        <div className="flex flex-col gap-1">
          <label className="field-label" htmlFor="request-urgency">Urgency</label>
          <select className="field min-h-11 min-w-0 text-base" id="request-urgency" name="urgency" defaultValue="medium">
            <option value="low">Flexible</option>
            <option value="medium">Normal</option>
            <option value="high">Urgent</option>
          </select>
        </div>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="field-label">Exact address (optional)</span>
          <input className="field min-h-11 min-w-0 text-base" name="address" maxLength={400} autoComplete="street-address" aria-describedby="request-address-help" />
        </label>
        <p id="request-address-help" className="-mt-2 text-xs text-[var(--courtyard-muted)] sm:col-span-2">Shared with the provider you assign.</p>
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
    <details className="mt-4 border-t border-[var(--courtyard-border)] pt-3">
      <summary className="cursor-pointer text-sm font-semibold text-brand-700">Leave a review</summary>
      <form className="mt-3" onSubmit={submit}>
        <fieldset className="space-y-3" disabled={saving}>
          <div className="flex max-w-xs flex-col gap-1">
            <label className="field-label" htmlFor={`rating-${requestId}`}>Rating</label>
            <select className="field min-h-11 min-w-0 text-base" id={`rating-${requestId}`} name="rating" required defaultValue="">
              <option value="" disabled>Select a rating</option>
              {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} {rating === 1 ? "star" : "stars"}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="field-label" htmlFor={`review-${requestId}`}>Feedback (optional)</label>
            <textarea className="field min-h-11 min-w-0 text-base" id={`review-${requestId}`} name="comment" maxLength={2000} rows={3} />
            <p className="text-xs text-[var(--courtyard-muted)]">Your feedback is shared with the provider. Your rating contributes to their public score.</p>
          </div>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <button type="submit" className="btn-primary">{saving ? "Submitting…" : "Submit review"}</button>
        </fieldset>
      </form>
    </details>
  );
}

export function ServiceRequests() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestId = searchParams.get("requestId");
  const requestPath = endpoint + "/mine" + (requestId ? "?" + new URLSearchParams({ requestId }) : "");
  const requests = useServiceData(requestPath);
  useServiceNotificationTarget("service-request-", Boolean(requests.data));
  const requestedCategory = searchParams.get("category");
  const initialCategory = Object.hasOwn(PROVIDER_CATEGORIES, requestedCategory) ? requestedCategory : "";
  const [formOpen, setFormOpen] = useState(false);
  const showForm = formOpen || Boolean(initialCategory);
  const closeForm = () => {
    setFormOpen(false);
    if (initialCategory) {
      const next = new URLSearchParams(searchParams);
      next.delete("category");
      setSearchParams(next, { replace: true });
    }
  };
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
    <div className="marketplace mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--courtyard-border)] bg-[var(--courtyard-stone)] p-4 sm:p-6">
        <div>
          <h1 className="market-section-title">My service requests</h1>
          <p className="market-muted mt-2 text-sm">Request work, compare quotes, and track your provider’s progress.</p>
        </div>
        <button type="button" className="btn-primary" aria-expanded={showForm} aria-controls={showForm ? "new-service-request" : undefined} onClick={() => showForm ? closeForm() : setFormOpen(true)}>
          {showForm ? "Close request form" : "New request"}
        </button>
      </header>
      {showForm && <RequestForm key={initialCategory} initialCategory={initialCategory} onCreated={() => {
        closeForm();
        setNotice("Request submitted. Available quotes will appear on your request.");
        requests.reload();
      }} />}
      {notice && <p className="mt-4 text-sm text-brand-700" role="status">{notice}</p>}
      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}
      {requests.loading && <p className="mt-5 text-sm text-[var(--courtyard-muted)]" role="status">Loading requests…</p>}
      {requests.error && <div className="mt-5"><p className="text-sm text-red-700" role="alert">{requests.error}</p><button type="button" className="btn-secondary mt-2" onClick={requests.reload}>Try again</button></div>}
      {requests.data?.requests.length === 0 && <p className="card mt-5 p-5 text-sm text-[var(--courtyard-muted)]">You haven’t submitted a service request yet.</p>}
      <div className="mt-5 space-y-4">
        {requests.data?.requests.map((request) => (
          <article key={request._id} id={`service-request-${request._id}`} tabIndex={-1} aria-labelledby={`request-title-${request._id}`} className="card min-w-0 scroll-mt-24 p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 id={`request-title-${request._id}`} className="min-w-0 break-words font-serif text-xl font-bold">{request.title}</h2>
              <ServiceStatus status={request.status} />
            </div>
            <p className="mt-1 text-sm text-[var(--courtyard-muted)]">{[PROVIDER_CATEGORIES[request.category], request.city, request.neighborhood].filter(Boolean).join(" · ")}</p>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-700">{request.description}</p>
            {request.assignedProviderRef && <p className="mt-3 text-sm font-semibold text-brand-700">
              Assigned provider · {request.quotes.find((quote) => quote.status === "accepted")?.provider?.businessName || request.assignedProviderRef.username}
            </p>}
            <ServiceNextStep>{customerNextStep(request)}</ServiceNextStep>
            <h3 className="mt-4 font-semibold">{request.status === "accepted" || request.status === "done" ? "Agreed quote and history" : "Quotes"}</h3>
            {request.quotes.length === 0 && <p className="mt-1 text-sm text-[var(--courtyard-muted)]">No quotes yet.</p>}
            <ul className="mt-2 space-y-2">
              {request.quotes.map((quote) => {
                const name = quote.provider?.businessName || quote.provider?.username || "Service provider";
                const amount = formatQuoteAmount(quote.amount, quote.currency);
                return (
                  <li key={quote._id} className="rounded-xl border border-[var(--courtyard-border)] p-3 sm:p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="min-w-0 break-words font-semibold">{name}</p>
                      <p className="font-semibold">{amount}</p>
                    </div>
                    {quote.message && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-[var(--courtyard-muted)]">{quote.message}</p>}
                    <div className="mt-2">
                      <ServiceStatus status={quote.status} quote unavailable={quote.status === "pending" && !quote.available} />
                    </div>
                    {["open", "quoted"].includes(request.status) && quote.available && (
                      choice?.quote._id === quote._id ? (
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-[var(--courtyard-stone)] p-3">
                          <p className="w-full break-words text-sm">Assign {name} for {amount}? This request can only have one provider.</p>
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
                <section className="mt-4 border-t border-[var(--courtyard-border)] pt-3">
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
