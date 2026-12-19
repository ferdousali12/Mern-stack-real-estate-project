import { REQUEST_STATUS } from "../utils/serviceRequests.js";

const quoteLabels = { pending: "Awaiting decision", accepted: "Accepted quote", declined: "Declined" };

export function ServiceStatus({ status, quote = false, unavailable = false }) {
  const label = unavailable ? "Provider unavailable" : (quote ? quoteLabels : REQUEST_STATUS)[status];
  const positive = !unavailable && (status === "accepted" || status === "done");
  const waiting = !unavailable && ["pending", "quoted"].includes(status);
  const tone = positive ? "bg-emerald-100 text-emerald-950" : waiting ? "bg-amber-100 text-amber-950" : "bg-stone-100 text-stone-800";
  return label ? <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</span> : null;
}

export function ServiceNextStep({ children }) {
  return children ? (
    <p className="mt-4 rounded-lg bg-[var(--courtyard-stone)] p-3 text-sm">
      <strong>Next step</strong>
      <span className="market-muted mt-1 block">{children}</span>
    </p>
  ) : null;
}
