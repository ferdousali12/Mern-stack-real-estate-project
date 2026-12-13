import { useState } from "react";
import { Link } from "react-router-dom";
import { friendlyErrorMessage } from "../utils/errors.js";
import { formatMoney, SUPPORTED_CURRENCIES } from "../utils/format.js";
import { PROVIDER_CATEGORIES } from "../utils/providerCategories.js";
import { REQUEST_STATUS, serviceRequestJson, useServiceData } from "../utils/serviceRequests.js";

function JobQuoteForm({ job, onSaved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setError("");
    try {
      await serviceRequestJson(`/api/provider/jobs/${job._id}/quote`, { method: "POST", body });
      onSaved();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };
  return (
    <details className="mt-3">
      <summary className="cursor-pointer font-semibold text-brand-700">{job.myQuote ? "Edit quote" : "Write a quote"}</summary>
      <form onSubmit={submit} className="mt-3">
        <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="field-label">Quote amount</span>
            <input className="field" name="amount" type="number" min="0.01" step="0.01" defaultValue={job.myQuote?.amount} required />
          </label>
          <div className="flex flex-col gap-1">
            <label className="field-label" htmlFor={`quote-currency-${job._id}`}>Quote currency</label>
            <select className="field" id={`quote-currency-${job._id}`} name="currency" defaultValue={job.myQuote?.currency || "USD"}>
              {SUPPORTED_CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor={`quote-message-${job._id}`} className="field-label">Message (optional)</label>
            <textarea id={`quote-message-${job._id}`} className="field" name="message" maxLength={2000} rows={2} defaultValue={job.myQuote?.message} />
          </div>
          {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
          <div className="sm:col-span-2"><button type="submit" className="btn-primary">{saving ? "Submitting…" : "Submit quote"}</button></div>
        </fieldset>
      </form>
    </details>
  );
}

function SectionState({ resource, empty }) {
  if (resource.loading) return <p className="mt-2 text-sm text-slate-600" role="status">Loading…</p>;
  if (resource.error) return <div className="mt-2"><p className="text-sm text-red-700" role="alert">{resource.error}</p><button type="button" className="btn-secondary mt-2" onClick={resource.reload}>Try again</button></div>;
  return empty ? <p className="mt-2 text-sm text-slate-600">{empty}</p> : null;
}

export function ProviderJobs() {
  const jobs = useServiceData("/api/provider/jobs");
  const quotes = useServiceData("/api/provider/quotes");
  const assignments = useServiceData("/api/provider/assignments");
  const [withdrawing, setWithdrawing] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const reload = () => {
    jobs.reload();
    quotes.reload();
    assignments.reload();
  };
  const withdraw = async (quote) => {
    setWithdrawing(true);
    setNotice("");
    setError("");
    try {
      await serviceRequestJson(`/api/provider/quotes/${quote._id}`, { method: "DELETE" });
      setNotice("Quote withdrawn.");
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setWithdrawing(false);
      reload();
    }
  };
  const complete = async (requestId) => {
    setCompleting(true);
    setNotice("");
    setError("");
    try {
      await serviceRequestJson(`/api/service-requests/${requestId}/status`, {
        method: "PATCH", body: { status: "done" },
      });
      setNotice("Job marked complete. The customer can now leave a review.");
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setCompleting(false);
      setConfirmingId(null);
      assignments.reload();
      quotes.reload();
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold text-slate-900">Provider jobs</h1>
      {notice && <p className="text-sm text-brand-700" role="status">{notice}</p>}
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      <section>
        <h2 className="section-title">Available requests</h2>
        {jobs.data?.pendingApproval ? (
          <p className="mt-2 text-sm text-slate-600">An approved <Link to="/provider/profile" className="font-semibold text-brand-700 underline">service profile</Link> is required to quote.</p>
        ) : <SectionState resource={jobs} empty={!jobs.data?.jobs.length && "No matching requests are open."} />}
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {jobs.data?.jobs.map((job) => (
            <article key={job._id} className="card p-4">
              <h3 className="font-semibold text-slate-900">{job.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{[PROVIDER_CATEGORIES[job.category], job.city].filter(Boolean).join(" · ")}</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{job.description}</p>
              <JobQuoteForm job={job} onSaved={() => {
                setNotice("Quote submitted.");
                reload();
              }} />
            </article>
          ))}
        </div>
      </section>
      <section>
        <h2 className="section-title">My quotes</h2>
        <SectionState resource={quotes} empty={!quotes.data?.quotes.length && "You haven’t submitted a quote yet."} />
        <ul className="mt-3 space-y-3">
          {quotes.data?.quotes.map((quote) => (
            <li key={quote._id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <h3 className="font-semibold text-slate-900">{quote.serviceRequestRef.title}</h3>
                <p className="text-sm text-slate-600">{formatMoney(quote.amount, quote.currency)} · <span className="capitalize">{quote.status}</span></p>
              </div>
              {quote.status === "pending" && ["open", "quoted"].includes(quote.serviceRequestRef.status) && (
                <button type="button" className="btn-danger" disabled={withdrawing} onClick={() => withdraw(quote)}>Withdraw quote</button>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="section-title">Assigned work</h2>
        <SectionState resource={assignments} empty={!assignments.data?.assignments.length && "Accepted work will appear here."} />
        <ul className="mt-3 space-y-3">
          {assignments.data?.assignments.map((request) => (
            <li key={request._id} className="card p-4">
              <h3 className="font-semibold text-slate-900">{request.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{REQUEST_STATUS[request.status]}{request.city && ` · ${request.city}`}</p>
              {request.address && <p className="mt-1 break-words text-sm text-slate-700">{request.address}</p>}
              {request.requesterRef?.username && <p className="mt-1 text-sm text-slate-700">{request.requesterRef.username}</p>}
              {request.requesterRef?.phone && <a className="mt-2 inline-block text-sm font-semibold text-brand-700" href={`tel:${request.requesterRef.phone}`}>Call {request.requesterRef.phone}</a>}
              {request.status === "accepted" && (
                confirmingId === request._id ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <p className="w-full text-sm text-slate-700">Confirm that the work is finished.</p>
                    <button type="button" className="btn-primary" disabled={completing} onClick={() => complete(request._id)}>Confirm completion</button>
                    <button type="button" className="btn-secondary" disabled={completing} onClick={() => setConfirmingId(null)}>Cancel</button>
                  </div>
                ) : (
                  <button type="button" className="btn-secondary mt-3" disabled={completing} onClick={() => setConfirmingId(request._id)}>Mark complete</button>
                )
              )}
              {request.myReview && (
                <section className="mt-3 border-t border-slate-100 pt-3">
                  <h4 className="font-semibold text-slate-900">Customer review</h4>
                  <p className="mt-1 text-sm text-slate-700">{request.myReview.rating} out of 5 stars</p>
                  {request.myReview.comment && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{request.myReview.comment}</p>}
                </section>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
