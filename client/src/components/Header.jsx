import { useEffect, useState } from "react";
import { FaBars, FaHeart, FaHome, FaInbox, FaSearch, FaTimes } from "react-icons/fa";
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { CountrySwitcher } from "./CountrySwitcher.jsx";
import { CurrencySwitcher } from "./CurrencySwitcher.jsx";
import { RoleBadge } from "./RoleBadge.jsx";

const navLinkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive
      ? "bg-brand-50 text-brand-700"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  }`;

const mobileNavLinkClass = ({ isActive }) =>
  `flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
    isActive
      ? "bg-brand-50 text-brand-700"
      : "text-slate-700 hover:bg-slate-100"
  }`;

export const Header = () => {
  const { user, setUser } = useUser();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlSearchTerm = searchParams.get("searchTerm") || "";
  const [searchState, setSearchState] = useState({
    value: urlSearchTerm,
    forUrl: urlSearchTerm,
  });
  // Keep the input in sync with the URL without a state-syncing effect.
  const searchTerm =
    searchState.forUrl === urlSearchTerm
      ? searchState.value
      : urlSearchTerm;
  const setSearchTerm = (next) =>
    setSearchState({
      value: typeof next === "function" ? next(searchTerm) : next,
      forUrl: urlSearchTerm,
    });
  const [signingOut, setSigningOut] = useState(false);
  const [menuState, setMenuState] = useState({
    open: false,
    path: location.pathname,
  });
  // Navigation closes the menu automatically because the path no longer
  // matches the path it was opened on.
  const menuOpen = menuState.open && menuState.path === location.pathname;
  const setMenuOpen = (next) =>
    setMenuState({
      open: typeof next === "function" ? next(menuOpen) : next,
      path: location.pathname,
    });
  const [unreadInquiries, setUnreadInquiries] = useState(0);
  const userRole = user?.role || "buyer";
  const canUseInbox =
    Boolean(user) && ["admin", "agent", "owner"].includes(userRole);

  useEffect(() => {
    if (!canUseInbox) return undefined;

    let active = true;

    const loadUnread = async () => {
      try {
        const res = await fetch("/api/inquiry/unread-count", {
          credentials: "include",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active) setUnreadInquiries(data.unread || 0);
      } catch {
        // Badge is optional; ignore transient failures.
      }
    };

    loadUnread();
    const timer = window.setInterval(loadUnread, 60000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [canUseInbox, location.pathname]);

  const handleSearch = (e) => {
    e.preventDefault();
    const term = searchTerm.trim();
    setMenuOpen(false);
    navigate(term ? `/?searchTerm=${encodeURIComponent(term)}` : "/");
  };

  const handleSignOut = async () => {
    try {
      setSigningOut(true);
      await fetch("/api/auth/signout", {
        method: "POST",
        credentials: "include",
      });
      setUser(null);
      setMenuOpen(false);
      navigate("/");
    } catch {
      setUser(null);
      navigate("/");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2"
          aria-label="Ferdous Estate home"
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
            <FaHome aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
            Ferdous<span className="text-brand-600">Estate</span>
          </span>
        </Link>

        <form
          onSubmit={handleSearch}
          className="hidden max-w-md flex-1 items-center gap-2 rounded-full border border-slate-200 bg-slate-100/80 px-4 py-2 transition focus-within:border-brand-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-500/10 md:flex"
        >
          <FaSearch className="shrink-0 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            placeholder="Search city, area, or property…"
            aria-label="Search listings"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          <button type="submit" className="sr-only">
            Search
          </button>
        </form>

        <nav className="ml-auto hidden items-center gap-1 lg:flex">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/about" className={navLinkClass}>
            About
          </NavLink>
          {user && (
            <NavLink to="/saved" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <FaHeart aria-hidden="true" />
                Saved
              </span>
            </NavLink>
          )}
          {canUseInbox && (
            <NavLink to="/inbox" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <FaInbox aria-hidden="true" />
                Inbox
                {unreadInquiries > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white">
                    {unreadInquiries > 9 ? "9+" : unreadInquiries}
                  </span>
                )}
              </span>
            </NavLink>
          )}
          {user && ["agent", "owner"].includes(userRole) && (
            <NavLink to="/create-listing" className={navLinkClass}>
              List property
            </NavLink>
          )}
          {user?.role === "admin" && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-3">
          <div className="hidden items-center gap-2 xl:flex">
            <CountrySwitcher />
            <CurrencySwitcher />
          </div>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                to="/profile"
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3 transition hover:border-brand-200 hover:bg-brand-50/60"
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">
                  {user.username?.charAt(0).toUpperCase() || "U"}
                </span>
                <span className="hidden max-w-[7rem] truncate text-sm font-medium text-slate-700 md:block">
                  {user.username}
                </span>
                <RoleBadge role={userRole} />
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="btn-ghost px-2.5 py-2 text-sm"
              >
                {signingOut ? "…" : "Sign out"}
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                to="/sign-in"
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                Sign in
              </Link>
              <Link to="/sign-up" className="btn-primary px-3.5 py-2">
                Get started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 lg:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <FaTimes aria-hidden="true" /> : <FaBars aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-5 pt-4 shadow-lg lg:hidden">
          <form
            onSubmit={handleSearch}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 focus-within:bg-white"
          >
            <FaSearch className="shrink-0 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search listings…"
              aria-label="Search listings"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
            <button type="submit" className="sr-only">
              Search
            </button>
          </form>

          <div className="mt-3 flex flex-wrap gap-2">
            <CountrySwitcher />
            <CurrencySwitcher />
          </div>

          <nav className="mt-3 flex flex-col gap-1">
            <NavLink to="/" end className={mobileNavLinkClass}>
              Home
            </NavLink>
            <NavLink to="/about" className={mobileNavLinkClass}>
              About
            </NavLink>
            {user && (
              <NavLink to="/saved" className={mobileNavLinkClass}>
                <FaHeart aria-hidden="true" />
                <span className="flex-1">Saved</span>
              </NavLink>
            )}
            {canUseInbox && (
              <NavLink to="/inbox" className={mobileNavLinkClass}>
                <FaInbox aria-hidden="true" />
                <span className="flex-1">Inbox</span>
                {unreadInquiries > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white">
                    {unreadInquiries > 9 ? "9+" : unreadInquiries}
                  </span>
                )}
              </NavLink>
            )}
            {user && (
              <NavLink to="/profile" className={mobileNavLinkClass}>
                Profile
              </NavLink>
            )}
            {user && ["agent", "owner"].includes(userRole) && (
              <NavLink to="/create-listing" className={mobileNavLinkClass}>
                List property
              </NavLink>
            )}
            {user?.role === "admin" && (
              <NavLink to="/admin" className={mobileNavLinkClass}>
                Admin
              </NavLink>
            )}
          </nav>

          <div className="mt-4 border-t border-slate-100 pt-4">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <Link
                  to="/profile"
                  className="flex min-w-0 items-center gap-2"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">
                    {user.username?.charAt(0).toUpperCase() || "U"}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {user.username}
                    </span>
                    <span className="text-xs text-slate-500">
                      {user.email}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/sign-in" className="btn-secondary">
                  Sign in
                </Link>
                <Link to="/sign-up" className="btn-primary">
                  Get started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {location.state?.welcomeMessage && (
        <p
          className="mx-auto max-w-7xl px-4 pb-3 text-sm text-brand-700 sm:px-6"
          role="status"
          aria-live="polite"
        >
          {location.state.welcomeMessage}
        </p>
      )}
    </header>
  );
};
