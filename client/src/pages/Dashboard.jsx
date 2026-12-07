import { useEffect, useState } from "react";
import {
  FaArrowRight,
  FaBriefcase,
  FaBuilding,
  FaCheckCircle,
  FaClipboardList,
  FaEye,
  FaHeart,
  FaHome,
  FaInbox,
  FaPlusCircle,
  FaRegCalendarAlt,
  FaSearch,
  FaShieldAlt,
  FaStar,
  FaTimes,
  FaTools,
  FaUserFriends,
  FaUsers,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import { RoleBadge } from "../components/RoleBadge.jsx";
import { STRINGS } from "../config/strings.js";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { formatDate, formatMoney } from "../utils/format.js";
import { useOnboarding } from "../utils/onboarding.js";
import { roleLabel } from "../utils/roles.js";

const S = STRINGS.dashboard;

function StatCard({ icon: Icon, label, value, to, tone = "brand" }) {
  const tones = {
    brand: "bg-brand-50 text-brand-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-600",
    slate: "bg-slate-100 text-slate-600",
    blue: "bg-blue-50 text-blue-700",
  };

  const content = (
    <>
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tones[tone]}`}
      >
        <Icon aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-slate-500">{label}</span>
        <span className="block font-display text-xl font-extrabold text-slate-900">
          {value}
        </span>
      </span>
    </>
  );

  const className = "card flex items-center gap-3 p-4";
  return to ? (
    <Link to={to} className={`${className} transition hover:border-brand-200`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

function QuickLink({ to, icon: Icon, children }) {
  return (
    <Link
      to={to}
      className="btn-secondary justify-between px-4 py-2.5 text-sm"
    >
      <span className="inline-flex items-center gap-2">
        <Icon aria-hidden="true" />
        {children}
      </span>
      <FaArrowRight className="text-[10px] text-slate-400" aria-hidden="true" />
    </Link>
  );
}

function Onboarding({ items, doneCount, total, onDismiss }) {
  if (items.length === 0) return null;
  const percent = Math.round((doneCount / total) * 100);

  return (
    <section className="card mt-6 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            {S.onboarding}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">{S.onboardingHint}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label={S.dismissOnboarding}
        >
          <FaTimes aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
          <span>{S.progress(doneCount, total)}</span>
          <span>{percent}%</span>
        </div>
        <div
          className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={doneCount}
          aria-label={S.progress(doneCount, total)}
        >
          <div
            className="h-full rounded-full bg-brand-500 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <ol className="mt-4 grid gap-2 sm:grid-cols-2">
        {items.map((step) => (
          <li key={step.key}>
            <Link
              to={step.to}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${
                step.done
                  ? "border-brand-100 bg-brand-50/50 text-slate-500"
                  : "border-slate-200 text-slate-800 hover:border-brand-200 hover:bg-slate-50"
              }`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${
                  step.done
                    ? "border-brand-500 bg-brand-500 text-white"
                    : "border-slate-300 text-transparent"
                }`}
              >
                <FaCheckCircle className="text-[11px]" aria-hidden="true" />
              </span>
              <span className={step.done ? "line-through" : "font-medium"}>
                {step.label}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TenancyCard({ tenancy }) {
  if (!tenancy) return null;

  return (
    <section className="card mt-6 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            {S.yourRent}
          </p>
          <h2 className="mt-1 font-display text-lg font-bold text-slate-900">
            {tenancy.listingRef?.name || S.tenantFallback}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {[tenancy.unitLabel, tenancy.listingRef?.address]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <Link to="/tenant" className="btn-primary px-4 py-2 text-sm">
          {S.viewRentHome}
          <FaArrowRight className="text-[10px]" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-500">{S.nextRentDue}</p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {tenancy.nextRentDue ? formatDate(tenancy.nextRentDue) : "—"}
          </p>
          <p className="mt-0.5 text-sm text-slate-600">
            {formatMoney(
              tenancy.rentAmount,
              tenancy.currency || "USD",
            )}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs text-slate-500">{STRINGS.tenant.documents}</p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {tenancy.documents?.length || 0}
          </p>
          <p className="mt-0.5 text-sm text-slate-600">
            {STRINGS.tenant.maintenance} · {STRINGS.tenant.requests}
          </p>
        </div>
      </div>
    </section>
  );
}

function RecentListings({ listings }) {
  if (!listings?.length) {
    return (
      <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
        {S.noListingsYet}
      </p>
    );
  }

  return (
    <ul className="mt-4 divide-y divide-slate-100">
      {listings.map((listing) => (
        <li key={listing._id} className="flex items-center gap-3 py-3">
          <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
            {listing.images?.[0] ? (
              <img
                src={listing.images[0]}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <Link
              to={`/listing/${listing._id}`}
              className="truncate font-medium text-slate-900 hover:text-brand-700"
            >
              {listing.name}
            </Link>
            <p className="mt-0.5 text-xs text-slate-500">
              {formatMoney(listing.regularPrice, listing.currency || "USD")}
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="capitalize">{listing.listingStatus}</span>
            </p>
          </div>
          <div className="hidden items-center gap-3 text-xs text-slate-500 sm:flex">
            <span className="inline-flex items-center gap-1">
              <FaEye aria-hidden="true" />
              {listing.phoneReveals || 0}
            </span>
            <span className="inline-flex items-center gap-1">
              <FaHeart aria-hidden="true" />
              {listing.favoriteCount || 0}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Dashboard() {
  const { user } = useUser();
  const role = user?.role || "buyer";
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/dashboard/summary", {
          credentials: "include",
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Could not load dashboard");
        setSummary(data);
      } catch (err) {
        if (err.name !== "AbortError") setError(friendlyErrorMessage(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    load();
    return () => controller.abort();
  }, [user?._id, role]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="skeleton h-40 rounded-3xl" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  const seller = summary?.seller;
  const buyer = summary?.buyer;
  const company = summary?.company;
  const provider = summary?.provider;
  const admin = summary?.admin;

  const stepsByRole = {
    buyer: [
      { key: "browse", label: STRINGS.tenant.browse || "Browse homes", to: "/" },
      {
        key: "save",
        label: S.savedHomes,
        to: "/saved",
        auto: (buyer?.savedCount || 0) > 0,
      },
      {
        key: "search",
        label: S.savedSearches,
        to: "/saved",
        auto: (buyer?.savedSearchCount || 0) > 0,
      },
      {
        key: "inquiry",
        label: "Contact a poster",
        to: "/",
        auto: (buyer?.inquiriesSent || 0) > 0,
      },
    ],
    owner: [
      {
        key: "list",
        label: S.createListing,
        to: "/create-listing",
        auto: (seller?.listings.total || 0) > 0,
      },
      {
        key: "inbox",
        label: "Check your inquiries",
        to: "/inbox",
        auto: (seller?.inquiries || 0) > 0,
      },
      {
        key: "tenant",
        label: "Add a tenant to a rental",
        to: "/tenant",
        auto: false,
      },
    ],
    agent: [
      {
        key: "list",
        label: S.createListing,
        to: "/create-listing",
        auto: (seller?.listings.total || 0) > 0,
      },
      {
        key: "inbox",
        label: "Follow up with a lead",
        to: "/inbox",
        auto: (seller?.inquiries || 0) > 0,
      },
      {
        key: "company",
        label: "Join or set up a company",
        to: "/team",
        auto: Boolean(seller?.hasCompany),
      },
    ],
    company: [
      {
        key: "profile",
        label: "Create your company profile",
        to: "/team",
        auto: Boolean(company?.hasCompany),
      },
      {
        key: "team",
        label: "Invite a teammate",
        to: "/team",
        auto: (company?.teamSize || 0) > 1,
      },
      {
        key: "list",
        label: "Add a listing",
        to: "/create-listing",
        auto: (company?.listings.total || 0) > 0,
      },
      {
        key: "inbox",
        label: "Open the shared inbox",
        to: "/inbox",
        auto: (company?.inquiries || 0) > 0,
      },
      {
        key: "approval",
        label: "Wait for admin approval",
        to: "/team",
        auto: company?.company?.approvalStatus === "approved",
      },
    ],
    provider: [
      {
        key: "profile",
        label: "Create your service profile",
        to: "/jobs",
        auto: Boolean(provider?.hasProfile),
      },
      {
        key: "approval",
        label: "Wait for admin approval",
        to: "/jobs",
        auto: provider?.approvalStatus === "approved",
      },
      {
        key: "quote",
        label: "Send your first quote",
        to: "/jobs",
        auto: (provider?.pendingQuotes || 0) > 0,
      },
      {
        key: "done",
        label: "Complete a job",
        to: "/jobs",
        auto: (provider?.completedJobs || 0) > 0,
      },
    ],
    admin: [
      {
        key: "listings",
        label: "Approve pending listings",
        to: "/admin?tab=listings",
        auto: (admin?.pendingListings || 0) === 0,
      },
      {
        key: "reports",
        label: "Resolve reports",
        to: "/admin?tab=reports",
        auto: (admin?.openReports || 0) === 0,
      },
      {
        key: "companies",
        label: "Review company profiles",
        to: "/admin?tab=companies",
        auto: (admin?.pendingCompanies || 0) === 0,
      },
      {
        key: "providers",
        label: "Review service profiles",
        to: "/admin?tab=providers",
        auto: (admin?.pendingProviders || 0) === 0,
      },
    ],
  };

  const steps = (stepsByRole[role] || stepsByRole.buyer).map((step) => ({
    ...step,
    label: step.label || "",
  }));

  // The onboarding hook owns dismissal so it survives reloads.
  const onboarding = useOnboarding(role, steps);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-teal-400/15 blur-3xl" />
        </div>
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-brand-300">
              {S.welcomeBack}
            </p>
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              {user?.username || "there"}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <RoleBadge role={role} />
              <span className="text-xs text-slate-400">
                {roleLabel(role)} workspace
              </span>
            </div>
          </div>
          {seller?.companyName && (
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-brand-200">
              <FaBuilding aria-hidden="true" />
              {seller.companyName}
            </span>
          )}
        </div>
      </section>

      {error && (
        <p
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}

      <Onboarding
        role={role}
        steps={steps}
        dismissed={onboarding.dismissed}
        onDismiss={onboarding.dismiss}
      />

      {(role === "buyer" || role === "owner" || role === "agent") && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={FaHeart}
              label={S.savedHomes}
              value={buyer?.savedCount || 0}
              to="/saved"
            />
            <StatCard
              icon={FaSearch}
              label={S.savedSearches}
              value={buyer?.savedSearchCount || 0}
              to="/saved"
            />
            <StatCard
              icon={FaInbox}
              label={S.inquiriesSent}
              value={buyer?.inquiriesSent || 0}
              to="/saved"
              tone="slate"
            />
            <StatCard
              icon={FaHome}
              label={S.yourRent}
              value={buyer?.tenancyCount || 0}
              to="/tenant"
              tone="blue"
            />
          </div>

          <TenancyCard tenancy={buyer?.activeTenancy} />

          <h2 className="section-title mt-8">{S.quickLinks}</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <QuickLink to="/" icon={FaSearch}>
              {S.browseHomes}
            </QuickLink>
            <QuickLink to="/saved" icon={FaHeart}>
              {S.viewSaved}
            </QuickLink>
            <QuickLink to="/tenant" icon={FaHome}>
              {S.viewRentHome}
            </QuickLink>
            <QuickLink to="/sign-in?redirect=/profile" icon={FaUsers}>
              {STRINGS.common.profile}
            </QuickLink>
          </div>
        </>
      )}

      {(role === "owner" || role === "agent") && seller && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={FaHome}
              label={S.activeListings}
              value={seller.listings.active}
              to="/create-listing"
            />
            <StatCard
              icon={FaClipboardList}
              label={S.pendingListings}
              value={seller.listings.pending}
              to="/create-listing"
              tone="amber"
            />
            <StatCard
              icon={FaEye}
              label={S.phoneReveals}
              value={seller.listings.phoneReveals}
              to="/profile"
              tone="blue"
            />
            <StatCard
              icon={FaInbox}
              label={S.unreadInquiries}
              value={seller.unreadInquiries}
              to="/inbox"
              tone={seller.unreadInquiries > 0 ? "red" : "slate"}
            />
          </div>

          <section className="card mt-6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {S.recentListings}
              </h2>
              <div className="flex gap-2">
                <Link
                  to="/create-listing"
                  className="btn-primary px-3 py-2 text-sm"
                >
                  <FaPlusCircle aria-hidden="true" />
                  {S.createListing}
                </Link>
                <Link to="/inbox" className="btn-secondary px-3 py-2 text-sm">
                  <FaInbox aria-hidden="true" />
                  {S.viewInbox}
                </Link>
              </div>
            </div>
            <RecentListings listings={seller.recentListings} />
          </section>
        </>
      )}

      {role === "company" && (
        <>
          {!company?.hasCompany ? (
            <section className="card mt-6 flex flex-col items-start gap-3 p-6">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                <FaBuilding aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl font-bold text-slate-900">
                {S.noCompanyYet}
              </h2>
              <p className="max-w-lg text-sm text-slate-500">
                Add your agency details once, then invite agents and share every
                lead from one inbox.
              </p>
              <Link to="/team" className="btn-primary mt-1">
                {STRINGS.team.createCompany}
                <FaArrowRight className="text-xs" aria-hidden="true" />
              </Link>
            </section>
          ) : (
            <>
              {company.company.approvalStatus !== "approved" && (
                <p
                  className={`mt-6 rounded-xl border px-4 py-3 text-sm ${
                    company.company.approvalStatus === "rejected"
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                  role="status"
                >
                  {company.company.approvalStatus === "rejected"
                    ? company.company.rejectionReason ||
                      "Your company profile needs changes."
                    : S.companyPending}
                </p>
              )}

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  icon={FaUsers}
                  label={S.teamSize}
                  value={company.teamSize}
                  to="/team"
                />
                <StatCard
                  icon={FaHome}
                  label={S.activeListings}
                  value={company.listings.active}
                  to="/team"
                />
                <StatCard
                  icon={FaInbox}
                  label={S.unreadInquiries}
                  value={company.unreadInquiries}
                  to="/inbox"
                  tone={company.unreadInquiries > 0 ? "red" : "slate"}
                />
                <StatCard
                  icon={FaRegCalendarAlt}
                  label={S.balanceThisMonth}
                  value={`${company.listingsThisMonth} new`}
                  to="/team"
                  tone="blue"
                />
              </div>

              <div className="mt-6 grid gap-4 lg:grid-cols-2">
                <section className="card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      {STRINGS.team.members}
                    </h2>
                    <Link
                      to="/team"
                      className="text-sm font-semibold text-brand-700 hover:underline"
                    >
                      {S.viewTeam}
                    </Link>
                  </div>
                  <ul className="mt-3 divide-y divide-slate-100">
                    {company.team.slice(0, 5).map((member) => (
                      <li
                        key={member._id}
                        className="flex items-center justify-between gap-2 py-2.5 text-sm"
                      >
                        <span className="font-medium text-slate-800">
                          {member.username}
                        </span>
                        <span className="text-xs capitalize text-slate-500">
                          {member.role}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link to="/inbox" className="btn-secondary px-3 py-2 text-sm">
                      <FaInbox aria-hidden="true" />
                      {S.viewInbox}
                    </Link>
                    <Link to="/create-listing" className="btn-primary px-3 py-2 text-sm">
                      <FaPlusCircle aria-hidden="true" />
                      {S.createListing}
                    </Link>
                  </div>
                </section>

                <section className="card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      {S.recentListings}
                    </h2>
                  </div>
                  <RecentListings listings={company.recentListings.slice(0, 5)} />
                </section>
              </div>
            </>
          )}
        </>
      )}

      {role === "provider" && (
        <>
          {!provider?.hasProfile ? (
            <section className="card mt-6 flex flex-col items-start gap-3 p-6">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-700">
                <FaTools aria-hidden="true" />
              </span>
              <h2 className="font-display text-xl font-bold text-slate-900">
                {S.noProviderYet}
              </h2>
              <p className="max-w-lg text-sm text-slate-500">
                Tell us what you fix and where you work. Approved providers can
                quote on tenant requests.
              </p>
              <Link to="/jobs" className="btn-primary mt-1">
                {STRINGS.jobs.profile}
                <FaArrowRight className="text-xs" aria-hidden="true" />
              </Link>
            </section>
          ) : (
            <>
              {provider.approvalStatus !== "approved" && (
                <p
                  className={`mt-6 rounded-xl border px-4 py-3 text-sm ${
                    provider.approvalStatus === "rejected"
                      ? "border-red-200 bg-red-50 text-red-700"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                  role="status"
                >
                  {provider.approvalStatus === "rejected"
                    ? provider.rejectionReason ||
                      "Your service profile needs changes."
                    : S.providerPending}
                </p>
              )}

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  icon={FaBriefcase}
                  label={S.openJobs}
                  value={provider.openJobs}
                  to="/jobs"
                />
                <StatCard
                  icon={FaTools}
                  label={S.activeJobs}
                  value={provider.activeJobs}
                  to="/jobs"
                  tone="blue"
                />
                <StatCard
                  icon={FaCheckCircle}
                  label={S.completedJobs}
                  value={provider.completedJobs}
                  to="/jobs"
                  tone="slate"
                />
                <StatCard
                  icon={FaStar}
                  label={S.rating}
                  value={
                    provider.ratingCount
                      ? `${provider.ratingAvg} (${provider.ratingCount})`
                      : "—"
                  }
                  to="/jobs"
                  tone="amber"
                />
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                <Link to="/jobs" className="btn-primary px-4 py-2.5 text-sm">
                  <FaBriefcase aria-hidden="true" />
                  {S.viewJobs}
                </Link>
                <Link to="/profile" className="btn-secondary px-4 py-2.5 text-sm">
                  <FaUserFriends aria-hidden="true" />
                  {STRINGS.common.profile}
                </Link>
              </div>
            </>
          )}
        </>
      )}

      {role === "admin" && admin && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={FaClipboardList}
              label={S.pendingListingsQueue}
              value={admin.pendingListings}
              to="/admin?tab=listings"
              tone="amber"
            />
            <StatCard
              icon={FaShieldAlt}
              label={S.openReports}
              value={admin.openReports}
              to="/admin?tab=reports"
              tone={admin.openReports > 0 ? "red" : "slate"}
            />
            <StatCard
              icon={FaBuilding}
              label={S.pendingCompanies}
              value={admin.pendingCompanies}
              to="/admin?tab=companies"
            />
            <StatCard
              icon={FaTools}
              label={S.pendingProviders}
              value={admin.pendingProviders}
              to="/admin?tab=providers"
            />
          </div>

          <section className="card mt-6 p-5">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {S.adminQueues}
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <QuickLink to="/admin?tab=listings" icon={FaClipboardList}>
                {S.pendingListingsQueue}
              </QuickLink>
              <QuickLink to="/admin?tab=reports" icon={FaShieldAlt}>
                {S.openReports}
              </QuickLink>
              <QuickLink to="/admin?tab=companies" icon={FaBuilding}>
                {S.pendingCompanies}
              </QuickLink>
              <QuickLink to="/admin?tab=providers" icon={FaTools}>
                {S.pendingProviders}
              </QuickLink>
              <QuickLink to="/admin?tab=users" icon={FaUsers}>
                {S.totalUsers}
              </QuickLink>
              <QuickLink to="/inbox" icon={FaInbox}>
                {S.viewInbox}
              </QuickLink>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
