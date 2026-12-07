import { useEffect, useState } from "react";
import { FaExclamationTriangle, FaTimes } from "react-icons/fa";

/**
 * Watches the API health endpoint and explains why the site looks empty.
 *
 * The React client can never talk to MongoDB directly: the browser only calls
 * the Express API, and Mongoose owns the database connection inside that API.
 * So "the database is off" almost always means the backend process is stopped.
 */
export function ServerStatusBanner() {
  const [status, setStatus] = useState("online");
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;

    const check = async () => {
      try {
        const res = await fetch("/api/health", { cache: "no-store" });

        if (!res.ok) {
          if (active) setStatus("api");
          return;
        }

        const data = await res.json();

        if (!active) return;
        setStatus(data?.db ? "online" : "db");
      } catch {
        if (active) setStatus("api");
      }
    };

    check();
    const timer = setInterval(check, 20000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (status === "online" || dismissed) return null;

  const isApiDown = status === "api";

  return (
    <div
      role="alert"
      className="border-b border-amber-200 bg-amber-50 text-amber-900"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-3 px-4 py-3 sm:px-6">
        <FaExclamationTriangle
          className="mt-0.5 shrink-0 text-amber-500"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">
            {isApiDown
              ? "The API server is offline — the site cannot load data."
              : "The API is running, but MongoDB is disconnected."}
          </p>
          <p className="mt-0.5 text-amber-800">
            {isApiDown
              ? "Your database is not broken. The React app only reads data through the Express backend, so start it with "
              : "Start your local MongoDB service (or check MONGO_URI in .env), then reload. The API is up but Mongoose has no connection."}
            {isApiDown ? (
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                npm run dev
              </code>
            ) : null}
            {isApiDown ? " (port 3000) to see listings again." : null}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="rounded-lg p-1.5 text-amber-700 transition hover:bg-amber-100"
          aria-label="Dismiss offline notice"
        >
          <FaTimes aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
