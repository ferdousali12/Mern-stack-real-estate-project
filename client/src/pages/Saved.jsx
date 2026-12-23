import { useEffect, useMemo, useState } from "react";
import { FaHome } from "react-icons/fa";
import { Link, useSearchParams } from "react-router-dom";
import { ListingCard } from "../components/ListingCard.jsx";
import { SavedSearches } from "../components/SavedSearches.jsx";
import { useFavorites } from "../context/favorites-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";
import { SAVED_SEARCHES_PATH } from "../utils/savedSearches.js";

function SavedListings() {
  const { ids } = useFavorites();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const load = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch("/api/user/favorites", {
          credentials: "include",
          signal: controller.signal,
        });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || "Could not load saved listings");
        }

        if (active) setListings(data.listings || []);
      } catch (err) {
        if (err.name !== "AbortError" && active) {
          setError(friendlyErrorMessage(err));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  // Hide cards immediately when the user unsaves them on this page.
  const visibleListings = useMemo(() => {
    const saved = new Set(ids.map(String));
    return listings.filter((listing) => saved.has(String(listing._id)));
  }, [ids, listings]);

  return (
    <section>
      <h1 className="buyer-title">Saved properties</h1>
      {!loading && !error && visibleListings.length > 0 && (
        <p className="market-muted mt-2 text-sm" role="status">
          {visibleListings.length} {visibleListings.length === 1 ? "property" : "properties"} saved
        </p>
      )}

      {error ? (
        <div className="card mt-5 space-y-3 p-4">
          <p className="text-sm text-red-700" role="alert">{error}</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setLoading(true);
              setError(null);
              setAttempt((current) => current + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <p className="sr-only" role="status">Loading saved properties…</p>
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >
              <div className="skeleton aspect-[4/3] rounded-none" />
              <div className="space-y-3 p-4">
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleListings.length === 0 ? (
        <div className="card buyer-empty mt-5">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <FaHome className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
            No saved properties yet
          </h2>
          <p className="market-muted mx-auto mt-1 max-w-sm text-sm">
            Save a property with the heart on its listing.
          </p>
          <Link to="/" className="btn-primary mt-5">
            Browse listings
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleListings.map((listing) => (
            <ListingCard key={listing._id} listing={listing} variant="collection" />
          ))}
        </div>
      )}
    </section>
  );
}

export function Saved() {
  const [searchParams] = useSearchParams();
  const showSearches = searchParams.get("view") === "searches";
  return (
    <div className="marketplace buyer-saved mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-9">
      <nav className="buyer-saved-nav" aria-label="Saved items">
        <Link
          to="/saved"
          aria-current={showSearches ? undefined : "page"}
        >
          Saved properties
        </Link>
        <Link
          to={SAVED_SEARCHES_PATH}
          aria-current={showSearches ? "page" : undefined}
        >
          Saved searches
        </Link>
      </nav>
      <div className="buyer-saved-content">
        {showSearches ? <SavedSearches /> : <SavedListings />}
      </div>
    </div>
  );
}
