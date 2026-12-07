import { useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "./user-context.js";
import { FavoritesContext } from "./favorites-context.js";

const EMPTY = [];

export function FavoritesProvider({ children }) {
  const { user } = useUser();
  const [ids, setIds] = useState(EMPTY);

  const userId = user?._id;

  useEffect(() => {
    if (!userId) return undefined;

    let active = true;

    const loadFavorites = async () => {
      try {
        const res = await fetch("/api/user/favorites", {
          credentials: "include",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active) setIds(Array.isArray(data.ids) ? data.ids : EMPTY);
      } catch {
        // Saved state is non-critical; the heart still works on click.
      }
    };

    loadFavorites();

    return () => {
      active = false;
    };
  }, [userId]);

  const isFavorite = useCallback(
    (listingId) => ids.includes(String(listingId)),
    [ids],
  );

  const toggle = useCallback(async (listingId) => {
    const res = await fetch(`/api/listing/${listingId}/favorite`, {
      method: "POST",
      credentials: "include",
    });
    const data = await res.json();

    if (!res.ok || data.success === false) {
      throw new Error(data.message || "Could not update saved listings");
    }

    setIds(Array.isArray(data.ids) ? data.ids : EMPTY);
    return data;
  }, []);

  const value = useMemo(
    () => ({
      ids: userId ? ids : EMPTY,
      isFavorite,
      toggle,
      count: userId ? ids.length : 0,
    }),
    [ids, isFavorite, toggle, userId],
  );

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
}
