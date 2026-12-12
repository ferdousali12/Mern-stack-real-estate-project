import { useEffect, useMemo, useState } from "react";
import { FaHeart, FaHome } from "react-icons/fa";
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
  }, []);

  // Hide cards immediately when the user unsaves them on this page.
  const visibleListings = useMemo(() => {
    const saved = new Set(ids.map(String));
    return listings.filter((listing) => saved.has(String(listing._id)));
  }, [ids, listings]);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
            <FaHeart aria-hidden="true" />
            Saved homes
          </span>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-slate-900">
            Your saved listings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Keep an eye on the properties you love and pick up where you left off.
          </p>
        </div>
        <span className="chip">
          <FaHeart aria-hidden="true" />
          {visibleListings.length} saved
        </span>
      </div>

      {error && (
        <p
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
        <div className="card mt-6 flex flex-col items-center justify-center px-6 py-16 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <FaHome className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
            Nothing saved yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Tap the heart on any listing to keep it here for later.
          </p>
          <Link to="/" className="btn-primary mt-5">
            Browse listings
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleListings.map((listing) => (
            <ListingCard key={listing._id} listing={listing} />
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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Saved items">
        <Link
          to="/saved"
          aria-current={showSearches ? undefined : "page"}
          className={showSearches ? "btn-secondary" : "btn-primary"}
        >
          Saved listings
        </Link>
        <Link
          to={SAVED_SEARCHES_PATH}
          aria-current={showSearches ? "page" : undefined}
          className={showSearches ? "btn-primary" : "btn-secondary"}
        >
          Saved searches
        </Link>
      </nav>
      {showSearches ? <SavedSearches /> : <SavedListings />}
    </div>
  );
}
