import { Link } from "react-router-dom";
import { BRAND } from "../config/brand.js";

const markSizes = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-9 w-9 rounded-xl",
  lg: "h-10 w-10 rounded-xl",
};

const textSizes = {
  sm: "text-base",
  md: "text-lg",
  lg: "text-xl",
};

/**
 * The house/arch mark on its own. Emerald gradient tile with an inline SVG so
 * it stays crisp at any size and never needs an extra network request.
 */
export function BrandMark({ size = "md", className = "" }) {
  return (
    <span
      className={`grid shrink-0 place-items-center bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm ${markSizes[size] ?? markSizes.md} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-[62%] w-[62%]"
        aria-hidden="true"
      >
        <path
          d="M12 2.6 2.8 10.2v10.4a1 1 0 0 0 1 1h5.3v-5.3a2.9 2.9 0 0 1 5.8 0v5.3h5.3a1 1 0 0 0 1-1V10.2L12 2.6Z"
          fill="currentColor"
        />
        <path
          d="M9.4 21.6v-5.3a2.6 2.6 0 0 1 5.2 0v5.3"
          stroke="#047857"
          strokeWidth="1.2"
        />
      </svg>
    </span>
  );
}

/**
 * Full lockup: mark + wordmark. `tone="light"` is for dark backgrounds
 * (auth brand panel); the default is for white/near-white surfaces.
 */
export function Logo({
  to = "/",
  size = "md",
  tone = "dark",
  showText = true,
  className = "",
  textClassName = "",
}) {
  const isLight = tone === "light";

  return (
    <Link
      to={to}
      className={`inline-flex shrink-0 items-center gap-2 ${className}`}
      aria-label={`${BRAND.name} home`}
    >
      <BrandMark size={size} />
      {showText && (
        <span
          className={`font-display font-extrabold tracking-tight ${
            textSizes[size] ?? textSizes.md
          } ${isLight ? "text-white" : "text-slate-900"} ${textClassName}`}
        >
          {BRAND.name}
          <span className={isLight ? "text-brand-400" : "text-brand-600"}>.</span>
        </span>
      )}
    </Link>
  );
}
