import { useEffect, useState } from "react";
import {
  FaArrowLeft,
  FaBuilding,
  FaMapMarkerAlt,
  FaPhone,
  FaUsers,
  FaWhatsapp,
} from "react-icons/fa";
import { Link, useParams } from "react-router-dom";
import { ListingCard } from "../components/ListingCard.jsx";
import { friendlyErrorMessage } from "../utils/errors.js";

const whatsappLink = (phone) =>
  `https://wa.me/${String(phone || "").replace(/[^\d]/g, "")}`;

export function PublicCompany() {
  const { slug } = useParams();
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(
          `/api/company/${encodeURIComponent(slug)}`,
          { signal: controller.signal },
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Company not found");
        setCompany(data);
      } catch (err) {
        if (err.name !== "AbortError") setError(friendlyErrorMessage(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    load();
    return () => controller.abort();
  }, [slug]);

  if (loading) {
    return (
      <div className="marketplace courtyard-public-agency mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="skeleton h-36 rounded-3xl" />
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="skeleton h-64 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="marketplace courtyard-public-agency mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 market-muted">
          <FaBuilding className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">
          Company not found
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {error || "This company may still be waiting for approval."}
        </p>
        <Link to="/" className="btn-primary mt-5">
          <FaArrowLeft aria-hidden="true" />
          Back to listings
        </Link>
      </div>
    );
  }

  return (
    <div className="marketplace courtyard-public-agency mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <section className="card overflow-hidden">
        <div className="workspace-header">
          <div className="flex flex-wrap items-center gap-5">
            <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[var(--courtyard-paper)] text-[var(--courtyard-ink)]">
              {company.logo ? (
                <img src={company.logo} alt="" className="h-full w-full object-cover" />
              ) : (
                <FaBuilding className="text-3xl" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="buyer-title break-words">
                {company.name}
              </h1>
              <p className="mt-1 flex items-center gap-2 text-sm market-muted">
                <FaMapMarkerAlt aria-hidden="true" />
                {[company.city, company.country].filter(Boolean).join(", ") ||
                  "Location not added"}
              </p>
              <p className="mt-2 flex items-center gap-2 text-xs market-muted">
                <FaUsers aria-hidden="true" />
                {company.teamSize || company.members?.length || 0} team members
              </p>
              <a href="#agency-listings" className="btn-secondary mt-4">View active listings</a>
            </div>
          </div>
        </div>

        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <h2 className="workspace-section-title">
              About the agency
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {company.description || "This agency has not added a description yet."}
            </p>

            {company.members?.length > 0 && (
              <>
                <h2 className="mt-6 workspace-section-title">
                  Team
                </h2>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {company.members.map((member) => (
                    <li
                      key={member.username}
                      className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-700"
                    >
                      {member.username}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <h2 className="workspace-section-title">
              Contact the agency
            </h2>
            <div className="mt-3 space-y-2">
              {company.phone ? (
                <>
                  <a
                    href={`tel:${company.phone}`}
                    className="btn-primary w-full px-3 py-2 text-sm"
                  >
                    <FaPhone aria-hidden="true" />
                    Call {company.phone}
                  </a>
                  <a
                    href={whatsappLink(company.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary w-full px-3 py-2 text-sm text-brand-700"
                  >
                    <FaWhatsapp aria-hidden="true" />
                    WhatsApp
                  </a>
                </>
              ) : (
                <p className="text-sm text-slate-500">
                  This agency has not shared a phone number yet.
                </p>
              )}
              {company.email && (
                <a
                  href={`mailto:${company.email}`}
                  className="btn-secondary w-full px-3 py-2 text-sm"
                >
                  Email the agency
                </a>
              )}
            </div>
          </aside>
        </div>
      </section>

      <section id="agency-listings" className="mt-8 scroll-mt-24" aria-labelledby="agency-listings-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="agency-listings-title" className="section-title">Active listings</h2>
          <Link
            to={`/?company=${encodeURIComponent(company.slug || company._id)}`}
            className="text-sm font-semibold text-brand-700 hover:underline"
          >
            Search this company&rsquo;s listings
          </Link>
        </div>

        {company.listings?.length ? (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {company.listings.map((listing) => (
              <ListingCard key={listing._id} listing={listing} />
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
            No active listings yet.
          </p>
        )}
      </section>
    </div>
  );
}
