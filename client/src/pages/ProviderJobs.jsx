import { useState } from "react";
import { ServiceNextStep, ServiceStatus } from "../components/ServiceProgress.jsx";
import { Link, useSearchParams } from "react-router-dom";
import { friendlyErrorMessage } from "../utils/errors.js";
import { SUPPORTED_CURRENCIES } from "../utils/format.js";
import { PROVIDER_CATEGORIES } from "../utils/providerCategories.js";
import { formatQuoteAmount, serviceRequestJson, useServiceData, useServiceNotificationTarget } from "../utils/serviceRequests.js";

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
    <details className="mt-4 border-t border-[var(--courtyard-border)] pt-2">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-[var(--courtyard-green)]">{job.myQuote ? "Edit quote" : "Write a quote"}</summary>
      <form onSubmit={submit} className="mt-3">
        <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="field-label">Quote amount</span>
            <input className="field min-h-11 min-w-0 text-base" name="amount" type="number" min="0.01" step="0.01" defaultValue={job.myQuote?.amount} required />
          </label>
          <div className="flex flex-col gap-1">
            <label className="field-label" htmlFor={`quote-currency-${job._id}`}>Quote currency</label>
            <select className="field min-h-11 min-w-0 text-base" id={`quote-currency-${job._id}`} name="currency" defaultValue={job.myQuote?.currency || "USD"}>
              {SUPPORTED_CURRENCIES.map((currency) => <option key={currency}>{currency}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label htmlFor={`quote-message-${job._id}`} className="field-label">Message (optional)</label>
            <textarea id={`quote-message-${job._id}`} className="field min-h-11 min-w-0 text-base" name="message" maxLength={2000} rows={2} defaultValue={job.myQuote?.message} />
          </div>
          {error && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{error}</p>}
          <div className="sm:col-span-2"><button type="submit" className="btn-primary">{saving ? "Saving…" : job.myQuote ? "Save quote changes" : "Submit quote"}</button></div>
        </fieldset>
      </form>
    </details>
  );
}

function SectionState({ resource, empty }) {
  if (resource.loading) return <p className="mt-2 text-sm text-[var(--courtyard-muted)]" role="status">Loading…</p>;
  if (resource.error) return <div className="mt-2"><p className="text-sm text-red-700" role="alert">{resource.error}</p><button type="button" className="btn-secondary mt-2" onClick={resource.reload}>Try again</button></div>;
  return empty ? <p className="mt-2 text-sm text-[var(--courtyard-muted)]">{empty}</p> : null;
}

export function ProviderJobs() {
  const jobs = useServiceData("/api/provider/jobs");
  const quotes = useServiceData("/api/provider/quotes");
  const [searchParams] = useSearchParams();
  const reviewJob = searchParams.get("reviewJob");
  const assignmentPath = "/api/provider/assignments" + (reviewJob ? "?" + new URLSearchParams({ reviewJob }) : "");
  const assignments = useServiceData(assignmentPath);
  useServiceNotificationTarget("assignment-", Boolean(assignments.data));
  useServiceNotificationTarget("review-", Boolean(assignments.data));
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
    <div className="marketplace workspace-page courtyard-services mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="workspace-header">
        <h1 className="market-section-title">Provider jobs</h1>
        <nav aria-label="Provider work sections" className="mt-4 flex flex-wrap gap-2">
          <a className="btn-secondary" href="#assigned-work">Assigned work</a>
          <a className="btn-secondary" href="#available-requests">Available requests</a>
          <a className="btn-secondary" href="#my-quotes">My quotes</a>
        </nav>
      </header>
      <nav className="workspace-sections mt-4" aria-label="Provider work sections">
          <a href="#assigned-work-title">Assigned work</a>
          <a href="#available-requests-title">Available requests</a>
          <a href="#my-quotes-title">My quotes</a>
        </nav>
      {notice && <p className="text-sm text-brand-700" role="status">{notice}</p>}
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      <section id="assigned-work" aria-labelledby="assigned-work-title" className="scroll-mt-24">
        <h2 id="assigned-work-title" className="market-section-title scroll-mt-24">Assigned work</h2>
        <SectionState resource={assignments} empty={!assignments.data?.assignments.length && "Accepted work will appear here."} />
        <ul className="mt-3 space-y-3">
          {assignments.data?.assignments.map((request) => (
            <li key={request._id} id={`assignment-${request._id}`} tabIndex={-1} className="card scroll-mt-24 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="min-w-0 break-words font-serif text-lg font-bold">{request.title}</h3>
                <ServiceStatus status={request.status} />
              </div>
              {request.city && <p className="mt-1 text-sm text-[var(--courtyard-muted)]">{[request.city, request.neighborhood].filter(Boolean).join(" · ")}</p>}
              {request.address && <p className="mt-1 break-words text-sm text-slate-700">{request.address}</p>}
              {request.requesterRef?.username && <p className="mt-1 text-sm text-slate-700">{request.requesterRef.username}</p>}
              {request.requesterRef?.phone && <a className="mt-2 inline-block text-sm font-semibold text-brand-700" href={`tel:${request.requesterRef.phone}`}>Call {request.requesterRef.phone}</a>}
              {request.status === "accepted" && <ServiceNextStep>Arrange the work with the customer, then mark it complete when finished.</ServiceNextStep>}
              {request.status === "accepted" && (
                confirmingId === request._id ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <p className="w-full text-sm text-slate-700">Confirm that the work is finished.</p>
                    <button type="button" className="btn-primary" disabled={completing} onClick={() => complete(request._id)}>Confirm completion</button>
                    <button type="button" className="btn-secondary" disabled={completing} onClick={() => setConfirmingId(null)}>Cancel</button>
                  </div>
                ) : (
                  <button type="button" className="btn-primary mt-3" disabled={completing} onClick={() => setConfirmingId(request._id)}>Mark complete</button>
                )
              )}
              {request.myReview && (
                <section id={`review-${request._id}`} tabIndex={-1} aria-label="Customer review" className="mt-3 scroll-mt-24 border-t border-[var(--courtyard-border)] pt-3">
                  <h4 className="font-semibold text-slate-900">Customer review</h4>
                  <p className="mt-1 text-sm text-slate-700">{request.myReview.rating} out of 5 stars</p>
                  {request.myReview.comment && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{request.myReview.comment}</p>}
                </section>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section id="available-requests" aria-labelledby="available-requests-title" className="scroll-mt-24">
        <h2 id="available-requests-title" className="market-section-title scroll-mt-24">Available requests</h2>
        {jobs.data?.pendingApproval ? (
          <p className="mt-2 text-sm text-[var(--courtyard-muted)]">An approved <Link to="/provider/profile" className="font-semibold text-brand-700 underline">service profile</Link> is required to quote.</p>
        ) : <SectionState resource={jobs} empty={!jobs.data?.jobs.length && "No matching requests are open."} />}
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {jobs.data?.jobs.map((job) => (
            <article key={job._id} className="card min-w-0 p-4 sm:p-5">
              <h3 className="break-words font-serif text-lg font-bold">{job.title}</h3>
              <p className="mt-1 text-sm text-[var(--courtyard-muted)]">{[PROVIDER_CATEGORIES[job.category], job.city, job.neighborhood].filter(Boolean).join(" · ")}</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">{job.description}</p>
              <ServiceNextStep>{job.myQuote
                ? "Wait for the customer’s decision. You can edit your quote while the request is open."
                : "Send a price and describe what the quote covers."}</ServiceNextStep>
              <JobQuoteForm job={job} onSaved={() => {
                setError("");
                setNotice(job.myQuote ? "Quote updated. The customer can review the new terms." : "Quote submitted. The customer can now review it.");
                reload();
              }} />
            </article>
          ))}
        </div>
      </section>
      <section id="my-quotes" aria-labelledby="my-quotes-title" className="scroll-mt-24">
        <h2 id="my-quotes-title" className="market-section-title scroll-mt-24">My quotes</h2>
        <SectionState resource={quotes} empty={!quotes.data?.quotes.length && "You haven’t submitted a quote yet."} />
        <ul className="mt-3 space-y-3">
          {quotes.data?.quotes.map((quote) => (
            <li key={quote._id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <h3 className="break-words font-serif text-lg font-bold">{quote.serviceRequestRef.title}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold">{formatQuoteAmount(quote.amount, quote.currency)}</span>
                  <ServiceStatus status={quote.status} quote />
                </div>
              </div>
              {quote.status === "pending" && ["open", "quoted"].includes(quote.serviceRequestRef.status) && (
                <button type="button" className="btn-danger" disabled={withdrawing} onClick={() => withdraw(quote)}>Withdraw quote</button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
