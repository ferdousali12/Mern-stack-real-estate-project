import { useEffect, useState } from "react";
import { FaCheckCircle, FaTimes } from "react-icons/fa";
import { useLocation } from "react-router-dom";

/**
 * One-time welcome toast after sign-in or sign-up. The navigation state is
 * cleared by the next navigation, and this auto-dismisses so it never lingers.
 */
export function WelcomeToast() {
  const location = useLocation();
  const welcome = location.state?.welcome;
  const [dismissedKey, setDismissedKey] = useState(null);

  useEffect(() => {
    if (!welcome) return undefined;
    const timer = window.setTimeout(() => {
      setDismissedKey(location.key);
    }, 7000);
    return () => window.clearTimeout(timer);
  }, [welcome, location.key]);

  if (!welcome || dismissedKey === location.key) return null;

  return (
    <div
      className="fixed bottom-20 right-4 z-[60] flex max-w-sm items-start gap-3 rounded-2xl border border-brand-200 bg-white p-4 shadow-xl md:bottom-6"
      role="status"
      aria-live="polite"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
        <FaCheckCircle aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-slate-900">
          Welcome{welcome.name ? `, ${welcome.name}` : ""}!
        </p>
        <p className="mt-0.5 text-sm text-slate-500">
          You are all set. Pick up wherever you like.
        </p>
      </div>
      <button
        type="button"
        onClick={() => setDismissedKey(location.key)}
        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        aria-label="Dismiss welcome message"
      >
        <FaTimes aria-hidden="true" />
      </button>
    </div>
  );
}
