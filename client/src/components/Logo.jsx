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

export function BrandMark({ size = "md", className = "" }) {
  return (
    <span className={`courtyard-mark ${markSizes[size] ?? markSizes.md} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none" className="h-full w-full" aria-hidden="true">
        <path d="M8 25V14a8 8 0 0 1 16 0v11M13 25v-8a3 3 0 0 1 6 0v8M6 25h20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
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
          className={`courtyard-wordmark ${
            textSizes[size] ?? textSizes.md
          } ${isLight ? "text-white" : "text-slate-900"} ${textClassName}`}
        >
          {BRAND.name}
        </span>
      )}
    </Link>
  );
}
