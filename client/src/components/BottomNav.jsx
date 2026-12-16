import {
  FaBuilding,
  FaHeart,
  FaHome,
  FaInbox,
  FaKey,
  FaPlusCircle,
  FaShieldAlt,
  FaSignInAlt,
  FaThLarge,
  FaUser,
  FaUsers,
} from "react-icons/fa";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { usePreferences } from "../context/preferences-context.js";
import { searchSignInPath } from "../utils/postAuthRedirect.js";
import { useUser } from "../context/user-context.js";
import { STRINGS } from "../config/strings.js";

const item = (to, label, icon, active) => ({ to, label, icon, active });

const exploreItem = item(
  "/",
  STRINGS.bottomNav.explore,
  FaHome,
  (pathname, params) =>
    pathname === "/" && !["rent", "sale"].includes(params.get("type")),
);
const rentItem = item(
  "/?type=rent",
  STRINGS.bottomNav.rent,
  FaKey,
  (pathname, params) => pathname === "/" && params.get("type") === "rent",
);
const buyItem = item(
  "/?type=sale",
  STRINGS.bottomNav.buy,
  FaBuilding,
  (pathname, params) => pathname === "/" && params.get("type") === "sale",
);
const savedItem = item(
  "/saved",
  STRINGS.bottomNav.saved,
  FaHeart,
  (pathname) => pathname === "/saved",
);
const dashboardItem = item(
  "/dashboard",
  STRINGS.bottomNav.dashboard,
  FaThLarge,
  (pathname) => pathname === "/dashboard",
);
const adminItem = item(
  "/admin",
  STRINGS.bottomNav.admin,
  FaShieldAlt,
  (pathname) => pathname === "/admin",
);
const listItem = item(
  "/create-listing",
  STRINGS.bottomNav.list,
  FaPlusCircle,
  (pathname) =>
    pathname === "/create-listing" || pathname.startsWith("/update-listing/"),
);
const inboxItem = item(
  "/inbox",
  STRINGS.bottomNav.inbox,
  FaInbox,
  (pathname) => pathname === "/inbox",
);
const profileItem = item(
  "/profile",
  STRINGS.bottomNav.profile,
  FaUser,
  (pathname) => pathname === "/profile",
);
const companyItem = item(
  "/company",
  STRINGS.bottomNav.team,
  FaUsers,
  (pathname) => pathname === "/company" || pathname.startsWith("/company/"),
);
const signInItem = item(
  "/sign-in",
  STRINGS.bottomNav.signIn,
  FaSignInAlt,
  (pathname) => pathname === "/sign-in",
);

const getItems = (role) => {
  switch (role) {
    case "buyer":
    case "provider":
      return [exploreItem, savedItem, dashboardItem, profileItem];
    case "owner":
    case "agent":
      return [dashboardItem, listItem, inboxItem, companyItem];
    case "company":
      return [dashboardItem, inboxItem, companyItem, profileItem];
    case "admin":
      return [dashboardItem, adminItem, inboxItem, profileItem];
    default:
      return [exploreItem, rentItem, buyItem, signInItem];
  }
};

export function BottomNav() {
  const { user } = useUser();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { displayCurrency } = usePreferences();
  const signInTo = searchSignInPath(location, displayCurrency);
  const items = getItems(user?.role);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 min-h-[var(--mobile-nav-height)] border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
      aria-label={STRINGS.bottomNav.label}
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {items.map(({ to, label, icon: Icon, active }) => {
          const isActive = active(location.pathname, searchParams);
          return (
            <li key={label}>
              <Link
                to={to === "/sign-in" ? signInTo : to}
                aria-current={isActive ? "page" : undefined}
                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition ${
                  isActive
                    ? "text-brand-700"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span
                  className={`grid h-8 w-12 place-items-center rounded-full transition ${
                    isActive ? "bg-brand-50" : ""
                  }`}
                >
                  <Icon className="text-base" aria-hidden="true" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="pb-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
