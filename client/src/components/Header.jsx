import { ServiceNotifications } from "./ServiceNotifications.jsx";
import { useEffect, useRef, useState } from "react";
import {
  FaChevronDown,
  FaInbox,
  FaSearch,
  FaSignOutAlt,
  FaSlidersH,
  FaThLarge,
  FaTimes,
  FaTools,
  FaUser,
  FaUsers,
} from "react-icons/fa";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { usePreferences } from "../context/preferences-context.js";
import { searchSignInPath } from "../utils/postAuthRedirect.js";
import { useUser } from "../context/user-context.js";
import { STRINGS } from "../config/strings.js";
import { Logo } from "./Logo.jsx";
import { CountrySwitcher } from "./CountrySwitcher.jsx";
import { CurrencySwitcher } from "./CurrencySwitcher.jsx";
import { RoleBadge } from "./RoleBadge.jsx";

const INBOX_ROLES = ["admin", "agent", "owner", "company"];

const getPrimaryAction = (role) => {
  switch (role) {
    case "owner":
    case "agent":
      return { to: "/create-listing", label: STRINGS.primaryActions[role] };
    case "admin":
      return { to: "/admin", label: STRINGS.primaryActions.admin };
    case "company":
      return { to: "/company", label: STRINGS.primaryActions.company };
    case "provider":
      return { to: "/provider/profile", label: STRINGS.primaryActions.provider };
    case "buyer":
    default:
      return { to: "/saved", label: STRINGS.primaryActions.buyer };
  }
};

const menuItemClass =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:bg-slate-100";

function SearchForm({
  value,
  onChange,
  onSubmit,
  className = "",
  autoFocus = false,
}) {
  return (
    <form role="search" onSubmit={onSubmit} className={className}>
      <FaSearch className="shrink-0 text-slate-400" aria-hidden="true" />
      <input
        type="text"
        placeholder={STRINGS.header.searchPlaceholder}
        aria-label={STRINGS.header.searchLabel}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoFocus={autoFocus}
        className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
      />
      <button type="submit" className="sr-only">
        {STRINGS.common.search}
      </button>
    </form>
  );
}

export const Header = () => {
  const { user, setUser } = useUser();
  const location = useLocation();
  const { displayCurrency } = usePreferences();
  const signInTo = searchSignInPath(location, displayCurrency);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlSearchTerm = searchParams.get("searchTerm") || "";
  const [searchState, setSearchState] = useState({
    value: urlSearchTerm,
    forUrl: urlSearchTerm,
  });
  const searchTerm =
    searchState.forUrl === urlSearchTerm
      ? searchState.value
      : urlSearchTerm;
  const setSearchTerm = (next) =>
    setSearchState({
      value: typeof next === "function" ? next(searchTerm) : next,
      forUrl: urlSearchTerm,
    });

  const [prefsOpen, setPrefsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const [unreadInquiries, setUnreadInquiries] = useState(0);
  const prefsRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const accountRef = useRef(null);
  const accountMenuRef = useRef(null);

  const userRole = user?.role || "buyer";
  const canUseInbox = Boolean(user) && INBOX_ROLES.includes(userRole);
  const primaryAction = user ? getPrimaryAction(userRole) : null;
  const isHome = location.pathname === "/";
  const isMarketplace = isHome || location.pathname.startsWith("/listing/");
  const closeMenus = () => {
    setPrefsOpen(false);
    setAccountOpen(false);
    setSearchOpen(false);
    mobileMenuRef.current?.removeAttribute("open");
  };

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

  // Close popovers on outside click or Escape.
  useEffect(() => {
    if (!prefsOpen && !accountOpen && !searchOpen) return undefined;

    const onPointerDown = (event) => {
      if (
        prefsOpen &&
        prefsRef.current &&
        !prefsRef.current.contains(event.target)
      ) {
        setPrefsOpen(false);
      }
      if (
        accountOpen &&
        accountRef.current &&
        !accountRef.current.contains(event.target)
      ) {
        setAccountOpen(false);
      }
    };

    const onKeyDown = (event) => {
      if (event.key === "Escape") closeMenus();
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountOpen, prefsOpen, searchOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    const firstItem = accountMenuRef.current?.querySelector('[role="menuitem"]');
    firstItem?.focus();
  }, [accountOpen]);

  const handleSearch = (event) => {
    event.preventDefault();
    const term = searchTerm.trim();
    closeMenus();
    navigate(term ? `/?searchTerm=${encodeURIComponent(term)}` : "/");
  };

  const handleSignOut = async () => {
    setSignOutFailed(false);
    try {
      setSigningOut(true);
      const response = await fetch("/api/auth/signout", {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error("Sign out failed");
      setUser(null);
      closeMenus();
      navigate("/");
    } catch {
      setSignOutFailed(true);
    } finally {
      setSigningOut(false);
    }
  };

  const openPreferences = () => {
    setAccountOpen(false);
    setPrefsOpen(true);
  };

  return (
    <header className={`sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md ${isMarketplace ? "marketplace-header" : ""}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
        <Logo />

        {!isHome && (
          <SearchForm
            value={searchTerm}
            onChange={setSearchTerm}
            onSubmit={handleSearch}
            className="mx-auto hidden max-w-md flex-1 items-center gap-2 rounded-full border border-slate-200 bg-slate-100/80 px-4 py-2 transition focus-within:border-brand-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-500/10 md:flex"
          />
        )}

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Link
            to="/providers"
            onClick={closeMenus}
            aria-label="Service providers"
            className="market-header-service inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <FaTools aria-hidden="true" />
            <span className="hidden lg:inline">Services</span>
          </Link>
          {!isHome && (
            <button
              type="button"
              onClick={() => setSearchOpen((open) => !open)}
              className="market-header-search grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 md:hidden"
              aria-label={
                searchOpen
                  ? STRINGS.header.closeSearch
                  : STRINGS.header.openSearch
              }
              aria-expanded={searchOpen}
            >
              {searchOpen ? (
                <FaTimes aria-hidden="true" />
              ) : (
                <FaSearch aria-hidden="true" />
              )}
            </button>
          )}

          <div className="relative" ref={prefsRef}>
            <button
              type="button"
              onClick={() => {
                setAccountOpen(false);
                setPrefsOpen((open) => !open);
              }}
              className="market-header-prefs inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label={STRINGS.header.openPreferences}
              aria-haspopup="dialog"
              aria-expanded={prefsOpen}
            >
              <FaSlidersH aria-hidden="true" />
              <span className="hidden lg:inline">
                {STRINGS.common.preferences}
              </span>
            </button>

            {prefsOpen && (
              <div
                role="dialog"
                aria-label={STRINGS.common.preferences}
                className="market-header-preferences absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"
              >
                <p className="px-1 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {STRINGS.common.preferences}
                </p>
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <p className="mb-2 text-xs font-semibold text-slate-500">
                    {STRINGS.header.countryLanguage}
                  </p>
                  <CountrySwitcher />
                </div>
                <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <p className="mb-2 text-xs font-semibold text-slate-500">
                    {STRINGS.header.currency}
                  </p>
                  <CurrencySwitcher />
                </div>
                <p className="mt-2 px-1 text-xs text-slate-400">
                  {STRINGS.header.preferencesHint}
                </p>
              </div>
            )}
          </div>

          {user ? (
            <>
              <ServiceNotifications key={user._id} />
              {canUseInbox && (
                <Link
                  to="/inbox"
                  onClick={closeMenus}
                  className="relative grid h-10 w-10 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  aria-label={
                    unreadInquiries > 0
                      ? STRINGS.header.inboxWithCount(unreadInquiries)
                      : STRINGS.common.inbox
                  }
                >
                  <FaInbox aria-hidden="true" />
                  {unreadInquiries > 0 && (
                    <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                      {unreadInquiries > 9 ? "9+" : unreadInquiries}
                    </span>
                  )}
                </Link>
              )}

              {primaryAction && (
                <Link
                  to={primaryAction.to}
                  onClick={closeMenus}
                  className="btn-primary hidden px-3.5 py-2 md:inline-flex"
                >
                  {primaryAction.label}
                </Link>
              )}

              <div className="relative" ref={accountRef}>
                <button
                  type="button"
                  onClick={() => {
                    setPrefsOpen(false);
                    setAccountOpen((open) => !open);
                  }}
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2 text-sm font-medium text-slate-700 transition hover:border-brand-200 hover:bg-brand-50/60 sm:pr-3"
                  aria-label={STRINGS.header.openAccount}
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                >
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">
                    {user.username?.charAt(0).toUpperCase() || "U"}
                  </span>
                  <span className="hidden max-w-[7rem] truncate md:block">
                    {user.username}
                  </span>
                  <FaChevronDown
                    className={`hidden text-[10px] text-slate-400 transition sm:block ${
                      accountOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {accountOpen && (
                  <div
                    ref={accountMenuRef}
                    role="menu"
                    aria-label={STRINGS.header.accountMenu}
                    className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
                  >
                    <div className="border-b border-slate-100 px-3 pb-3 pt-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {user.username}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {user.email}
                      </p>
                      <div className="mt-2">
                        <RoleBadge role={userRole} />
                      </div>
                    </div>
                    <div className="py-1.5">
                      <Link
                        to="/dashboard"
                        role="menuitem"
                        onClick={closeMenus}
                        className={menuItemClass}
                      >
                        <FaThLarge
                          className="text-slate-400"
                          aria-hidden="true"
                        />
                        {STRINGS.common.dashboard}
                      </Link>
                      {["company", "agent", "owner"].includes(userRole) && (
                        <Link
                          to="/company"
                          role="menuitem"
                          onClick={closeMenus}
                          className={menuItemClass}
                        >
                          <FaUsers
                            className="text-slate-400"
                            aria-hidden="true"
                          />
                          Team &amp; company
                        </Link>
                      )}
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={closeMenus}
                        className={menuItemClass}
                      >
                        <FaUser className="text-slate-400" aria-hidden="true" />
                        {STRINGS.common.profile}
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={openPreferences}
                        className={menuItemClass}
                      >
                        <FaSlidersH
                          className="text-slate-400"
                          aria-hidden="true"
                        />
                        {STRINGS.common.preferences}
                      </button>
                    </div>
                    <div className="border-t border-slate-100 pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleSignOut}
                        disabled={signingOut}
                        className={`${menuItemClass} text-red-600 hover:bg-red-50 disabled:opacity-60`}
                      >
                        <FaSignOutAlt aria-hidden="true" />
                        {signingOut
                          ? "Signing out…"
                          : STRINGS.common.signOut}
                      </button>
                      {signOutFailed && (
                        <p role="alert" className="px-3 py-2 text-sm text-red-600">
                          Couldn’t sign out. Try again.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link
                to={signInTo}
                className="hidden rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
              >
                {STRINGS.common.signIn}
              </Link>
              <Link
                to="/sign-up"
                className="market-header-join btn-primary px-3.5 py-2 text-sm"
              >
                {STRINGS.common.join}
              </Link>
            </>
          )}
          <details
            ref={mobileMenuRef}
            className="market-header-menu"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary>Menu</summary>
            <nav aria-label="Marketplace menu">
              {!isHome && (
                <button type="button" onClick={() => { closeMenus(); setSearchOpen(true); }}>
                  Search properties
                </button>
              )}
              <Link to="/providers" onClick={closeMenus}>Services</Link>
              <button type="button" onClick={() => { closeMenus(); openPreferences(); }}>Preferences</button>
              {!user && (
                <>
                  <Link to={signInTo} onClick={closeMenus}>Sign in</Link>
                  <Link to="/sign-up" onClick={closeMenus}>Create account</Link>
                </>
              )}
            </nav>
          </details>
        </div>
      </div>

      {searchOpen && !isHome && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <SearchForm
              value={searchTerm}
              onChange={setSearchTerm}
              onSubmit={handleSearch}
              autoFocus
              className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 focus-within:bg-white"
            />
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600"
              aria-label={STRINGS.header.closeSearch}
            >
              <FaTimes aria-hidden="true" />
            </button>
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
