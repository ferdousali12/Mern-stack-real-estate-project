import { getSavedSearchPath } from "./savedSearches.js";

/** Where each role should land after signing in. */
const ROLE_HOME = {
  admin: "/admin",
  buyer: "/dashboard",
  owner: "/dashboard",
  agent: "/dashboard",
  company: "/dashboard",
  provider: "/provider/profile",
};

export const getRoleHome = (role) => ROLE_HOME[role] || "/dashboard";

/** Only allow same-site paths, never protocol-relative or absolute URLs. */
export const safeInternalPath = (value) => {
  if (typeof value !== "string") return null;
  // Browsers normalize backslashes and strip tabs and line breaks in URLs.
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\t\r\n]/.test(value)) return null;
  return value;
};

export const signInPath = (returnTo) =>
  returnTo ? `/sign-in?redirect=${encodeURIComponent(returnTo)}` : "/sign-in";

export const searchSignInPath = ({ pathname, search }, displayCurrency) =>
  pathname === "/" && search
    ? signInPath(getSavedSearchPath(new URLSearchParams(search), displayCurrency))
    : "/sign-in";
