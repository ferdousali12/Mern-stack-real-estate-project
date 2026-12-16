import { useState } from "react";
import { FaRegBookmark } from "react-icons/fa";
import { Link } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { signInPath } from "../utils/postAuthRedirect.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { SAVED_SEARCHES_API, SAVED_SEARCHES_PATH } from "../utils/savedSearches.js";

export function SaveSearch({ searchPath }) {
  const { user, authLoading } = useUser();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const save = async (event) => {
    event.preventDefault();
    if (!label.trim()) {
      setError("Enter a name for this search.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const response = await fetch(SAVED_SEARCHES_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: label.trim(), query: searchPath }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Could not save this search");
      }
      setSaved(true);
      setOpen(false);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) return null;

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        {user ? (
          <>
            {saved ? (
              <p className="text-sm font-medium text-brand-700" role="status">Search saved.</p>
            ) : (
              <button
                type="button"
                className="btn-secondary px-3 py-2 text-xs"
                aria-expanded={open}
                disabled={saving}
                onClick={() => setOpen((current) => !current)}
              >
                <FaRegBookmark aria-hidden="true" />
                Save search
              </button>
            )}
            <Link to={SAVED_SEARCHES_PATH} className="btn-ghost px-3 py-2 text-xs">
              Saved searches
            </Link>
          </>
        ) : (
          <Link to={signInPath(searchPath)} className="btn-secondary px-3 py-2 text-xs">
            <FaRegBookmark aria-hidden="true" />
            Sign in to save search
          </Link>
        )}
      </div>

      {user && open && (
        <form onSubmit={save} className="card mt-3 space-y-3 p-4">
          <p className="text-sm text-slate-600">Save the filters applied to these results.</p>
          <label className="flex flex-col gap-1">
            <span className="field-label">Search name</span>
            <input
              className="field"
              maxLength={160}
              required
              value={label}
              onChange={(event) => setLabel(event.target.value)}
            />
          </label>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <button type="submit" className="btn-primary px-3 py-2 text-xs" disabled={saving}>
            {saving ? "Saving…" : "Save this search"}
          </button>
        </form>
      )}
    </div>
  );
}
