import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { friendlyErrorMessage } from "../utils/errors.js";
import { PROVIDER_CATEGORIES } from "../utils/providerCategories.js";

const toForm = (profile) => ({
  businessName: profile?.businessName || "",
  categories: profile?.categories || [],
  serviceAreas: (profile?.serviceAreas || []).join(", "),
  neighborhoods: (profile?.neighborhoods || []).join(", "),
  workOffered: profile?.workOffered || "",
  acceptsUrgentCalls: profile?.acceptsUrgentCalls ?? null,
  bio: profile?.bio || "",
  phone: profile?.phone || "",
});

export function ProviderProfile() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(() => toForm(null));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/provider/me", { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load your profile");
        if (!controller.signal.aborted) {
          setProfile(data);
          setForm(toForm(data));
        }
      } catch (err) {
        if (!controller.signal.aborted) setLoadError(friendlyErrorMessage(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, []);

  const update = (value) => {
    setSaved(false);
    setForm((current) => ({ ...current, ...value }));
  };

  const save = async (event) => {
    event.preventDefault();
    if (!form.categories.length) {
      setError("Choose at least one service category.");
      return;
    }
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/provider/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save your profile");
      setProfile(data);
      setForm(toForm(data));
      setSaved(true);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const status = profile?.approvalStatus;
  return (
    <div className="marketplace workspace-page courtyard-services mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:py-10">
      <header className="workspace-header">
        <h1 className="market-section-title">Service provider profile</h1>
      <p className="mt-2 text-sm text-slate-600">Tell customers what you do and where you work. An admin reviews your profile before it appears in the public directory.</p>
        <Link className="btn-secondary mt-4" to="/provider/jobs">Provider jobs</Link>
      </header>

      {status === "pending" && (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="status">Pending approval. Your profile is private while an admin reviews it.</p>
      )}
      {status === "rejected" && (
        <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          <p className="font-semibold">Profile needs changes</p>
          {profile.rejectionReason && <p className="mt-1 whitespace-pre-wrap break-words">{profile.rejectionReason}</p>}
          <p className="mt-1">Update your profile and submit it for another review.</p>
        </div>
      )}
      {status === "approved" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50 p-3 text-sm text-brand-800">
          <span>Approved and visible in the public directory.</span>
          <Link className="font-semibold underline" to={`/providers/${profile._id}`}>View public profile</Link>
        </div>
      )}

      {loading && <p className="mt-5 text-sm text-slate-500" role="status">Loading your profile…</p>}
      {loadError && <p className="mt-5 text-sm text-red-700" role="alert">{loadError}</p>}
      {!loading && !loadError && (
        <form className="card mt-5 p-5 sm:p-6" onSubmit={save}>
          <fieldset className="space-y-5" disabled={saving}>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Business name</span>
              <input className="field" autoComplete="organization" maxLength={160} required value={form.businessName} onChange={(event) => update({ businessName: event.target.value })} />
            </label>
            <fieldset>
              <legend className="field-label mb-2">Service categories</legend>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(PROVIDER_CATEGORIES).map(([value, label]) => (
                  <label key={value} className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      className="accent-brand-600"
                      checked={form.categories.includes(value)}
                      onChange={(event) => update({
                        categories: event.target.checked
                          ? [...form.categories, value]
                          : form.categories.filter((item) => item !== value),
                      })}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Cities you serve</span>
              <input className="field" placeholder="Peshawar, Islamabad" value={form.serviceAreas} onChange={(event) => update({ serviceAreas: event.target.value })} />
              <span className="text-xs text-slate-500">Separate cities with commas. These are used to match service requests.</span>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Neighborhoods you cover</span>
              <input className="field min-w-0 text-base" placeholder="Hayatabad, University Town" maxLength={3060}
                value={form.neighborhoods} onChange={(event) => update({ neighborhoods: event.target.value })} />
              <span className="market-muted text-xs">Separate neighborhood names with commas. Leave blank if you cover the whole of each listed city.</span>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Work you offer</span>
              <textarea className="field min-w-0 text-base" rows={3} maxLength={1000}
                placeholder="For example, leak repairs, lighting installation, or CCTV maintenance"
                value={form.workOffered} onChange={(event) => update({ workOffered: event.target.value })} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Do you take urgent calls?</span>
              <select className="field min-w-0 text-base" value={String(form.acceptsUrgentCalls ?? "")}
                onChange={(event) => update({ acceptsUrgentCalls: event.target.value === "" ? null : event.target.value === "true" })}>
                <option value="">Not specified</option>
                <option value="true">Yes, I take urgent calls</option>
                <option value="false">No, scheduled work only</option>
              </select>
              <span className="market-muted text-xs">Choose Yes only if customers can call your public phone about urgent work.</span>
            </label>
            <div className="flex flex-col gap-1.5">
              <label className="field-label" htmlFor="provider-bio">About your business</label>
              <textarea id="provider-bio" className="field" rows={4} maxLength={4000} value={form.bio} onChange={(event) => update({ bio: event.target.value })} />
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="field-label">Public phone (optional)</span>
              <input className="field" type="tel" autoComplete="tel" placeholder="+92 300 1234567" value={form.phone} onChange={(event) => update({ phone: event.target.value })} />
              <span className="text-xs text-slate-500">Include your country code. This number appears on your profile after approval.</span>
            </label>
            {status === "approved" && <p className="text-sm text-slate-600">Changes return the profile to review before it appears publicly again.</p>}
            {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
            {saved && <p className="text-sm text-brand-700" role="status">Profile saved.</p>}
            <button className="btn-primary" type="submit">
              {saving ? "Saving…" : "Submit profile for review"}
            </button>
          </fieldset>
        </form>
      )}
    </div>
  );
}
