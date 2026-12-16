import { useState } from "react";
import { FaHeart, FaRegHeart } from "react-icons/fa";
import { useLocation, useNavigate } from "react-router-dom";
import { usePreferences } from "../context/preferences-context.js";
import { searchSignInPath, signInPath } from "../utils/postAuthRedirect.js";
import { useFavorites } from "../context/favorites-context.js";
import { useUser } from "../context/user-context.js";

export function FavoriteButton({
  listingId,
  initialCount = 0,
  variant = "icon",
  className = "",
}) {
  const { user } = useUser();
  const { isFavorite, toggle } = useFavorites();
  const navigate = useNavigate();
  const location = useLocation();
  const { displayCurrency } = usePreferences();
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const saved = user ? isFavorite(listingId) : false;

  const handleClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (!user) {
      const redirect = `${location.pathname}${location.search}`;
      navigate(
        location.pathname === "/" && location.search
          ? searchSignInPath(location, displayCurrency)
          : signInPath(redirect),
      );
      return;
    }

    try {
      setPending(true);
      setError("");
      const data = await toggle(listingId);
      setCount(data.favoriteCount ?? count);
    } catch (err) {
      setError(err.message || "Could not update saved listings");
    } finally {
      setPending(false);
    }
  };

  if (variant === "detail") {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={handleClick}
          disabled={pending}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved" : "Save this listing"}
          className="btn-secondary px-3 py-2 text-sm"
        >
          {saved ? (
            <FaHeart className="text-red-500" aria-hidden="true" />
          ) : (
            <FaRegHeart aria-hidden="true" />
          )}
          {saved ? "Saved" : "Save"}
          {count > 0 && (
            <span className="ml-0.5 text-xs text-slate-500">({count})</span>
          )}
        </button>
        {error && (
          <p className="mt-1 text-xs text-red-600" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save this listing"}
      title={saved ? "Remove from saved" : "Save this listing"}
      className={`inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1.5 text-slate-600 shadow-sm backdrop-blur transition hover:bg-white hover:text-red-500 ${className}`}
    >
      {saved ? (
        <FaHeart className="text-red-500" aria-hidden="true" />
      ) : (
        <FaRegHeart aria-hidden="true" />
      )}
      <span className="text-[11px] font-semibold tabular-nums">{count}</span>
    </button>
  );
}
