import { useCallback, useEffect, useState } from "react";
import {
  FaBuilding,
  FaCheckCircle,
  FaCopy,
  FaExternalLinkAlt,
  FaInbox,
  FaPhone,
  FaPlusCircle,
  FaTrash,
  FaUserPlus,
  FaUsers,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { formatDate } from "../utils/format.js";

const APPROVAL_STYLES = {
  approved: "bg-brand-100 text-brand-800",
  pending: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-700",
};

const EMPTY_FORM = {
  name: "",
  description: "",
  city: "",
  country: "",
  phone: "",
  email: "",
  logo: "",
};

export function Company() {
  const { user } = useUser();
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("agent");
  const [inviting, setInviting] = useState(false);
  const [latestInvite, setLatestInvite] = useState(null);

  const loadCompany = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/company/me", { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not load company");
      setCompany(data || null);
      if (data) {
        setForm({
          name: data.name || "",
          description: data.description || "",
          city: data.city || "",
          country: data.country || "",
          phone: data.phone || "",
          email: data.email || "",
          logo: data.logo || "",
        });
      }
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCompany();
  }, [loadCompany]);

  const updateField = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const submitCompany = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      setError(null);
      setNotice(null);
      const res = await fetch("/api/company/me", {
        method: company ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not save company");
      setNotice(
        company
          ? "Company profile saved."
          : "Company created. An admin will review it before it appears publicly.",
      );
      await loadCompany();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const inviteMember = async (event) => {
    event.preventDefault();
    try {
      setInviting(true);
      setError(null);
      setNotice(null);
      const res = await fetch("/api/company/me/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not invite teammate");
      setLatestInvite(data);
      setInviteEmail("");
      setNotice(
        `Invite ready for ${data.email}. It expires in 7 days and joins automatically when they sign up or sign in with that email.`,
      );
      await loadCompany();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setInviting(false);
    }
  };

  const copyLink = async (joinUrl) => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${joinUrl}`,
      );
      setNotice("Invite link copied. Send it to your teammate.");
    } catch {
      setError("Could not copy the link. Select and copy it manually.");
    }
  };

  const revokeInvite = async (inviteId) => {
    try {
      setError(null);
      const res = await fetch(`/api/company/me/invites/${inviteId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not revoke invite");
      await loadCompany();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const updateMemberRole = async (memberId, role) => {
    try {
      setError(null);
      const res = await fetch(`/api/company/me/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not update member");
      await loadCompany();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  const removeMember = async (memberId, username) => {
    if (!window.confirm(`Remove ${username} from your company?`)) return;
    try {
      setError(null);
      const res = await fetch(`/api/company/me/members/${memberId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not remove member");
      await loadCompany();
    } catch (err) {
      setError(friendlyErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="skeleton h-32 rounded-3xl" />
        <div className="mt-6 skeleton h-64 rounded-2xl" />
      </div>
    );
  }

  if (!company) {
    const canCreate = ["company", "admin", "owner", "agent"].includes(
      user?.role,
    );

    return (
      <div className="marketplace workspace-page mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
          <FaBuilding aria-hidden="true" />
          Company onboarding
        </span>
        <h1 className="buyer-title mt-1">
          Set up your agency
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Add your company once, then invite agents and share every lead from one
          inbox. You can only belong to one company.
        </p>

        {error && (
          <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        {!canCreate ? (
          <div className="card mt-6 p-6">
            <p className="text-sm text-slate-600">
              Your account type cannot create a company profile. Create an agency
              account first, then finish onboarding here.
            </p>
            <Link to="/sign-up?role=company" className="btn-primary mt-4">
              Create an agency account
            </Link>
          </div>
        ) : (
          <CompanyForm
            form={form}
            updateField={updateField}
            onSubmit={submitCompany}
            saving={saving}
            submitLabel="Create company"
            error={error}
          />
        )}
      </div>
    );
  }

  const isManager = Boolean(company.isManager);
  const invites = company.invites || [];

  return (
    <div className="marketplace workspace-page mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="workspace-header flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-brand-50 text-brand-700">
            {company.logo ? (
              <img src={company.logo} alt="" className="h-full w-full object-cover" />
            ) : (
              <FaBuilding className="text-2xl" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="buyer-title break-words">
              {company.name}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {[company.city, company.country].filter(Boolean).join(", ") ||
                "Company workspace"}
            </p>
            <span
              className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                APPROVAL_STYLES[company.approvalStatus] ||
                "bg-slate-100 text-slate-600"
              }`}
            >
              {company.approvalStatus}
            </span>
          </div>
        </div>
        <div className="workspace-actions">
          <Link to="/inbox" className="btn-primary px-3 py-2 text-sm">
            <FaInbox aria-hidden="true" />
            Shared inbox
          </Link>
          {company.approvalStatus === "approved" && company.slug && (
            <Link
              to={`/company/${company.slug}`}
              className="btn-secondary px-3 py-2 text-sm"
            >
              <FaExternalLinkAlt aria-hidden="true" />
              Public page
            </Link>
          )}
        </div>
      </div>

      {error && (
        <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800" role="status">
          {notice}
        </p>
      )}

      {company.approvalStatus !== "approved" && (
        <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800" role="status">
          {company.approvalStatus === "rejected"
            ? company.rejectionReason || "Your company profile needs changes."
            : "Your company is waiting for admin approval. Only you can see it until then."}
        </p>
      )}

      <nav className="workspace-sections mt-4" aria-label="Agency sections">
        <a href="#agency-profile">Company profile</a>
        <a href="#agency-team">Team</a>
        {isManager && <a href="#agency-invitations">Invitations</a>}
      </nav>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-6">
          <section id="agency-profile" aria-labelledby="agency-profile-title" className="card scroll-mt-24 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 id="agency-profile-title" className="workspace-section-title">
                Company profile
              </h2>
              {!isManager && (
                <span className="text-xs font-medium text-slate-500">
                  Read-only
                </span>
              )}
            </div>
            {isManager ? (
              <CompanyForm
                form={form}
                updateField={updateField}
                onSubmit={submitCompany}
                saving={saving}
                submitLabel="Save company"
                compact
              />
            ) : (
              <div className="mt-4 space-y-2 text-sm text-slate-600">
                <p>{company.description || "No company description yet."}</p>
                <p className="flex items-center gap-2">
                  <FaPhone className="text-slate-400" aria-hidden="true" />
                  {company.phone || "No company phone yet"}
                </p>
              </div>
            )}
          </section>

          {isManager && (
            <section id="agency-invitations" aria-labelledby="agency-invitations-title" className="card scroll-mt-24 p-5">
              <h2 id="agency-invitations-title" className="workspace-section-title">
                Invite an agent
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Invitations are valid for 7 days. If the email has no account yet,
                the invite is applied automatically when they sign up.
              </p>

              <form onSubmit={inviteMember} className="mt-4 flex flex-wrap gap-2">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  placeholder="agent@example.com"
                  aria-label="Agent email"
                  className="field min-w-0 flex-1"
                />
                <select
                  value={inviteRole}
                  onChange={(event) => setInviteRole(event.target.value)}
                  aria-label="Invite role"
                  className="field w-auto"
                >
                  <option value="agent">Agent</option>
                  <option value="manager">Manager</option>
                </select>
                <button
                  type="submit"
                  disabled={inviting}
                  className="btn-primary px-4 py-2 text-sm"
                >
                  <FaUserPlus aria-hidden="true" />
                  {inviting ? "Inviting…" : "Create invite"}
                </button>
              </form>

              {latestInvite?.joinUrl && (
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Share this link
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate text-xs text-slate-700">
                      {`${window.location.origin}${latestInvite.joinUrl}`}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyLink(latestInvite.joinUrl)}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      <FaCopy aria-hidden="true" />
                      Copy
                    </button>
                  </div>
                </div>
              )}

              {invites.length > 0 && (
                <ul className="mt-4 divide-y divide-slate-100">
                  {invites.map((invite) => (
                    <li
                      key={invite._id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-slate-800">
                          {invite.email}
                        </span>
                        <span className="text-xs text-slate-500">
                          {invite.role} · expires {formatDate(invite.expiresAt)}
                        </span>
                      </span>
                      <span className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyLink(invite.joinUrl)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <FaCopy aria-hidden="true" />
                          Copy link
                        </button>
                        <button
                          type="button"
                          onClick={() => revokeInvite(invite._id)}
                          className="btn-ghost px-2 py-1.5 text-xs text-red-600"
                        >
                          Revoke
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <section id="agency-team" aria-labelledby="agency-team-title" className="card scroll-mt-24 p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="agency-team-title" className="workspace-section-title">
              <FaUsers className="mr-1.5 inline text-slate-400" aria-hidden="true" />
              Team ({company.members?.length || 0})
            </h2>
          </div>

          <ul className="mt-3 divide-y divide-slate-100">
            {(company.members || []).map((member) => (
              <li key={member._id} className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {member.username}
                      {member.memberRole === "owner" && (
                        <span className="ml-1.5 text-xs font-medium text-brand-700">
                          (owner)
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {member.email}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-600">
                    {member.memberRole}
                  </span>
                </div>

                {isManager && member.memberRole !== "owner" && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <select
                      value={member.memberRole}
                      onChange={(event) =>
                        updateMemberRole(member._id, event.target.value)
                      }
                      aria-label={`Role for ${member.username}`}
                      className="field w-auto py-1 text-xs"
                    >
                      <option value="agent">Agent</option>
                      <option value="manager">Manager</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeMember(member._id, member.username)}
                      className="btn-ghost px-2 py-1 text-xs text-red-600"
                    >
                      <FaTrash aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {isManager && (
            <p className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
              <FaCheckCircle className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
              Agents can see shared inquiries and the assignee, but only owners and
              managers can reassign leads.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function CompanyForm({
  form,
  updateField,
  onSubmit,
  saving,
  submitLabel,
  compact = false,
  error,
}) {
  return (
    <form onSubmit={onSubmit} className={compact ? "mt-4" : "card mt-6 p-5 sm:p-6"}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-slate-600">
            Company name
          </span>
          <input
            type="text"
            required
            value={form.name}
            onChange={updateField("name")}
            className="field"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-slate-600">
            About the company
          </span>
          <textarea
            rows={4}
            value={form.description}
            onChange={updateField("description")}
            className="field"
            placeholder="What kind of properties does your agency handle?"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">
            Phone
          </span>
          <input
            type="tel"
            value={form.phone}
            onChange={updateField("phone")}
            className="field"
            placeholder="+92 300 1234567"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">
            City
          </span>
          <input
            type="text"
            value={form.city}
            onChange={updateField("city")}
            className="field"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">
            Country code
          </span>
          <input
            type="text"
            maxLength={2}
            value={form.country}
            onChange={updateField("country")}
            className="field uppercase"
            placeholder="PK"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-slate-600">
            Company email
          </span>
          <input
            type="email"
            value={form.email}
            onChange={updateField("email")}
            className="field"
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-slate-600">
            Logo URL
          </span>
          <input
            type="url"
            value={form.logo}
            onChange={updateField("logo")}
            className="field"
            placeholder="https://…"
          />
        </label>
      </div>

      {error && (
        <p className="mt-3 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="btn-primary mt-4 px-4 py-2.5 text-sm"
      >
        <FaPlusCircle aria-hidden="true" />
        {saving ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
