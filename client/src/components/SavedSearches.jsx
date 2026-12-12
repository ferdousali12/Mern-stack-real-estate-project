import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { friendlyErrorMessage } from "../utils/errors.js";
import { isPropertySearchPath, SAVED_SEARCHES_API } from "../utils/savedSearches.js";

export function SavedSearches() {
  const [searches, setSearches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [removeError, setRemoveError] = useState("");
  const [removingId, setRemovingId] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(SAVED_SEARCHES_API, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Could not load saved searches");
        }
        if (!controller.signal.aborted) setSearches(data.savedSearches || []);
      } catch (err) {
        if (!controller.signal.aborted) setLoadError(friendlyErrorMessage(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    load();
    return () => controller.abort();
  }, [loadAttempt]);

  const remove = async (id) => {
    setRemovingId(id);
    setRemoveError("");
    setNotice("");
    try {
      const response = await fetch(`${SAVED_SEARCHES_API}/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok && response.status !== 404) {
        const data = await response.json();
        throw new Error(data.message || "Could not delete this search");
      }
      setSearches((current) => current.filter((search) => search._id !== id));
      setNotice("Search deleted.");
    } catch (err) {
      setRemoveError(friendlyErrorMessage(err));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section>
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900">
        Your saved searches
      </h1>
      {loading ? (
        <p className="mt-4 text-sm text-slate-500" role="status">Loading saved searches…</p>
      ) : loadError ? (
        <div className="card mt-4 space-y-3 p-4">
          <p className="text-sm text-red-700" role="alert">{loadError}</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setLoading(true);
              setLoadError("");
              setLoadAttempt((current) => current + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          {removeError && <p className="mt-4 text-sm text-red-700" role="alert">{removeError}</p>}
          {notice && <p className="mt-4 text-sm text-brand-700" role="status">{notice}</p>}
          {searches.length ? (
            <ul className="mt-5 space-y-3">
              {searches.map((search) => (
                <li key={search._id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold text-slate-900">{search.label}</h2>
                    {!isPropertySearchPath(search.query) && (
                      <p className="mt-1 text-sm text-slate-500">This search link is unavailable.</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isPropertySearchPath(search.query) && (
                      <Link
                        to={search.query}
                        aria-label={`Open search: ${search.label}`}
                        className="btn-secondary"
                      >
                        Open search
                      </Link>
                    )}
                    <button
                      type="button"
                      className="btn-danger"
                      aria-label={`Delete search: ${search.label}`}
                      disabled={removingId !== null}
                      onClick={() => remove(search._id)}
                    >
                      {removingId === search._id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="card mt-5 p-6">
              <h2 className="font-semibold text-slate-900">No saved searches yet</h2>
              <p className="mt-1 text-sm text-slate-500">Apply filters while browsing and select Save search.</p>
              <Link to="/" className="btn-primary mt-4">Browse listings</Link>
            </div>
          )}
        </>
      )}
    </section>
  );
}
