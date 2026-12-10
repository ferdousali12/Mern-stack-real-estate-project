import { useEffect, useRef, useState } from "react";
import { FaArrowRight, FaBuilding, FaCheckCircle } from "react-icons/fa";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useUser } from "../context/user-context.js";
import { friendlyErrorMessage } from "../utils/errors.js";

export function CompanyJoin() {
  const { user, authLoading, setUser } = useUser();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const token = searchParams.get("token") || "";
  const attempted = useRef(false);
  const [status, setStatus] = useState("idle");
  const [company, setCompany] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      const target = `${location.pathname}${location.search}`;
      navigate(`/sign-up?redirect=${encodeURIComponent(target)}`, {
        replace: true,
      });
    }
  }, [authLoading, user, navigate, location.pathname, location.search]);

  useEffect(() => {
    if (authLoading || !user || !token || attempted.current) return;
    attempted.current = true;

    const join = async () => {
      try {
        setStatus("joining");
        setError(null);
        const res = await fetch("/api/company/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Could not join company");

        setCompany(data.company);
        setStatus("joined");
        setUser((current) =>
          current && ["buyer", "company"].includes(current.role)
            ? { ...current, role: "agent" }
            : current,
        );
      } catch (err) {
        setError(friendlyErrorMessage(err));
        setStatus("error");
      }
    };

    join();
  }, [authLoading, user, token, setUser]);

  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <div className="card p-6 text-center sm:p-8">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
          {status === "joined" ? (
            <FaCheckCircle className="h-6 w-6" aria-hidden="true" />
          ) : (
            <FaBuilding className="h-6 w-6" aria-hidden="true" />
          )}
        </span>

        {!token ? (
          <>
            <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">
              Invitation link missing
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Ask your company owner for a fresh invitation link.
            </p>
            <Link to="/dashboard" className="btn-primary mt-5">
              Go to dashboard
            </Link>
          </>
        ) : status === "joined" ? (
          <>
            <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">
              You joined {company?.name || "the company"}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              You can now see the shared inbox and add listings for the agency.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link to="/company" className="btn-primary px-4 py-2 text-sm">
                Open company workspace
                <FaArrowRight className="text-xs" aria-hidden="true" />
              </Link>
              <Link to="/inbox" className="btn-secondary px-4 py-2 text-sm">
                Shared inbox
              </Link>
            </div>
          </>
        ) : error ? (
          <>
            <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">
              Could not join
            </h1>
            <p className="mt-1 text-sm text-red-600" role="alert">
              {error}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Make sure you are signed in with the email address that was invited.
            </p>
            <Link
              to={`/sign-in?redirect=${encodeURIComponent(
                `${location.pathname}${location.search}`,
              )}`}
              className="btn-primary mt-5"
            >
              Sign in with another account
            </Link>
          </>
        ) : (
          <>
            <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">
              Joining your company…
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Validating your invitation. This only takes a moment.
            </p>
            <div className="mt-5 skeleton h-10 w-48 mx-auto rounded-xl" />
          </>
        )}
      </div>
    </div>
  );
}
