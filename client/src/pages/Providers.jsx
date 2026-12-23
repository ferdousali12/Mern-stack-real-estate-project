import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { PROVIDER_CATEGORIES, providerCategoryLabels } from "../utils/providerCategories.js";

const featuredServices = [
  { category: "plumbing", title: "Plumbers", description: "Leaks, blocked drains, and fixture repairs." },
  { category: "electrical", title: "Electricians", description: "Lighting, sockets, and electrical repairs." },
  { category: "cctv_alarms", title: "CCTV and alarms", description: "Camera and alarm installation and maintenance." },
];

function usePublicProviders(path) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(path, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load service providers");
        if (!controller.signal.aborted) setResult({ path, data });
      } catch (err) {
        if (!controller.signal.aborted) {
          setResult({ path, error: friendlyErrorMessage(err) });
        }
      }
    }
    load();
    return () => controller.abort();
  }, [path]);

  return result?.path === path ? result : null;
}

function ProviderSummary({ provider }) {
  return (
    <dl className="mt-3 space-y-2 text-sm">
      <div>
        <dt className="font-semibold text-slate-800">Services</dt>
        <dd className="text-slate-600">{providerCategoryLabels(provider.categories)}</dd>
      </div>
      {provider.serviceAreas?.length > 0 && (
        <div>
          <dt className="font-semibold text-slate-800">Cities served</dt>
          <dd className="break-words text-slate-600">{provider.serviceAreas.join(", ")}</dd>
        </div>
      )}
      <div>
        <dt className="font-semibold">Neighborhoods covered</dt>
        <dd className="market-muted break-words">{provider.neighborhoods?.join(", ") || "Not listed"}</dd>
      </div>
      {provider.workOffered && (
        <div>
          <dt className="font-semibold">Work offered</dt>
          <dd className="market-muted whitespace-pre-wrap break-words">{provider.workOffered}</dd>
        </div>
      )}
      <div>
        <dt className="font-semibold">Urgent calls</dt>
        <dd className="market-muted">{provider.acceptsUrgentCalls === true
          ? "Accepts urgent calls"
          : provider.acceptsUrgentCalls === false ? "Scheduled work only" : "Not specified"}</dd>
      </div>
    </dl>
  );
}

export function ProviderDirectory() {
  const { user, authLoading } = useUser();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedCategory = searchParams.get("category");
  const category = Object.hasOwn(PROVIDER_CATEGORIES, requestedCategory) ? requestedCategory : "";
  const page = Math.min(Math.max(Number.parseInt(searchParams.get("page"), 10) || 1, 1), 10000);
  const query = new URLSearchParams({ category, page });
  const result = usePublicProviders(`/api/provider?${query}`);
  const providers = result?.data?.providers || [];

  const goToPage = (nextPage) => {
    const params = new URLSearchParams(searchParams);
    if (nextPage > 1) params.set("page", String(nextPage));
    else params.delete("page");
    setSearchParams(params);
  };

  return (
    <div className="marketplace courtyard-services mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="workspace-header flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="market-section-title">Service providers</h1>
          <p className="mt-2 text-sm text-slate-600">Find approved providers for work around your property.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/service-requests" className="btn-primary">{user ? "My service requests" : "Request a service"}</Link>
          {!authLoading && !user && <Link to="/sign-up?role=provider" className="btn-secondary">Join as a provider</Link>}
          {user?.role === "provider" && <Link to="/provider/jobs" className="btn-secondary">Provider jobs</Link>}
        </div>
      </div>

      <nav aria-label="Find property services" className="mt-6 grid gap-3 md:grid-cols-3">
        {featuredServices.map((service) => (
          <div key={service.category} className="card flex min-w-0 flex-col gap-3 p-4">
            <h2 className="font-serif text-xl font-bold">{service.title}</h2>
            <p className="market-muted text-sm">{service.description}</p>
            <div className="mt-auto flex flex-wrap gap-2">
              <Link className="btn-secondary" to={`/providers?category=${service.category}`}
                aria-current={category === service.category ? "page" : undefined}>
                Browse {service.title.toLowerCase()}
              </Link>
              <Link className="btn-primary" to={`/service-requests?category=${service.category}`}>
                Request {PROVIDER_CATEGORIES[service.category].toLowerCase()}
              </Link>
            </div>
          </div>
        ))}
      </nav>

      <label className="mt-5 flex max-w-xs flex-col gap-1.5">
        <span className="field-label">Service category</span>
        <select className="field" value={Object.hasOwn(PROVIDER_CATEGORIES, category) ? category : ""} onChange={(event) => {
          setSearchParams(event.target.value ? { category: event.target.value } : {});
        }}>
          <option value="">All services</option>
          {Object.entries(PROVIDER_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>

      {!result && <p className="mt-5 text-sm text-slate-500" role="status">Loading service providers…</p>}
      {result?.error && <p className="mt-5 text-sm text-red-700" role="alert">{result.error}</p>}
      {result?.data && !providers.length && <p className="card mt-5 p-5 text-sm text-slate-600">No approved providers found.</p>}
      {providers.length > 0 && (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {providers.map((provider) => (
            <li className="card min-w-0 p-5" key={provider._id}>
              <h2 className="break-words font-display text-lg font-bold text-slate-900">
                <Link className="hover:text-brand-700 hover:underline" to={`/providers/${provider._id}`}>{provider.businessName}</Link>
              </h2>
              <ProviderSummary provider={provider} />
              {provider.bio && <p className="mt-3 line-clamp-2 break-words text-sm text-slate-600">{provider.bio}</p>}
            </li>
          ))}
        </ul>
      )}
      {result?.data && (page > 1 || result.data.hasMore) && (
        <nav className="mt-5 flex flex-wrap items-center gap-3" aria-label="Provider results pages">
          <button className="btn-secondary" type="button" disabled={page === 1} onClick={() => goToPage(page - 1)}>Previous</button>
          <span className="text-sm text-slate-600">Page {page}</span>
          <button className="btn-secondary" type="button" disabled={!result.data.hasMore || page === 10000} onClick={() => goToPage(page + 1)}>Next</button>
        </nav>
      )}
    </div>
  );
}

export function PublicProvider() {
  const { id } = useParams();
  const result = usePublicProviders(`/api/provider/${encodeURIComponent(id)}`);
  const provider = result?.data;

  return (
    <div className="marketplace courtyard-services mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
      <Link className="text-sm font-semibold text-brand-700 hover:underline" to="/providers">All service providers</Link>
      {!result && <p className="mt-5 text-sm text-slate-500" role="status">Loading provider…</p>}
      {result?.error && <p className="card mt-5 p-5 text-sm text-slate-700" role="alert">{result.error}</p>}
      {provider && (
        <article className="card mt-5 overflow-hidden">
          <header className="workspace-header">
            <h1 className="market-section-title break-words">{provider.businessName}</h1>
            {provider.ratingCount > 0 && (
              <p className="mt-2 text-sm font-semibold text-brand-700">
                {provider.ratingAvg.toFixed(1)} out of 5 · {provider.ratingCount} {provider.ratingCount === 1 ? "review" : "reviews"}
              </p>
            )}
          </header>
          <div className="p-5 sm:p-7">
            <ProviderSummary provider={provider} />
            {provider.bio && <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{provider.bio}</p>}
            {provider.phone && <a className="btn-primary mt-5" href={`tel:${provider.phone}`}>Call {provider.phone}</a>}
          </div>
        </article>
      )}
    </div>
  );
}
