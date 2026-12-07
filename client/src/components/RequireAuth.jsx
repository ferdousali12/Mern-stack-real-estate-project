import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useUser } from "../context/user-context.js";

export function RequireAuth() {
  const { user, authLoading } = useUser();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-24">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600" />
        <p className="text-sm text-slate-500">Checking your account…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/sign-in"
        state={{ from: `${location.pathname}${location.search}` }}
        replace
      />
    );
  }

  return <Outlet />;
}
