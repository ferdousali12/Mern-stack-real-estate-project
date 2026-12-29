import { useEffect, useState } from "react";
import { FaBell } from "react-icons/fa";
import { Link } from "react-router-dom";
import { serviceRequestJson } from "../utils/serviceRequests.js";

const endpoint = "/api/service-requests/notifications";

function notificationTarget(item) {
  const customerRequest = `/service-requests?requestId=${item.requestId}#service-request-${item.requestId}`;
  switch (item.kind) {
    case "request":
      return { title: "Matching service request", to: "/provider/jobs" };
    case "quote-accepted":
      return { title: "Your quote was accepted", to: `/provider/jobs#assignment-${item.requestId}` };
    case "review":
      return { title: "New customer review", to: `/provider/jobs?reviewJob=${item.requestId}#review-${item.requestId}` };
    case "quote-updated":
    case "quote-withdrawn":
      return {
        title: item.kind === "quote-updated" ? "Provider updated a quote" : "Provider withdrew a quote",
        to: customerRequest,
      };
    case "job-completed":
      return { title: "Job completed", to: customerRequest };
    default:
      return { title: "New quote received", to: customerRequest };
  }
}

export function ServiceNotifications() {
  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [markError, setMarkError] = useState(false);
  const [marking, setMarking] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        const data = await serviceRequestJson(endpoint, { signal: controller.signal });
        if (!controller.signal.aborted) {
          if (!Array.isArray(data.items)) throw new Error("Invalid notification response");
          setFeed(data);
          setLoadError(false);
        }
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      } finally {
        loading = false;
      }
    };
    load();
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, 30000);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [refresh]);

  const markRead = async () => {
    setMarking(true);
    setMarkError(false);
    try {
      await serviceRequestJson(endpoint + "/read", { method: "PATCH", body: { through: feed.through } });
      setRefresh((value) => value + 1);
    } catch {
      setMarkError(true);
    } finally {
      setMarking(false);
    }
  };

  const unread = feed?.unread || 0;
  return (
    <div onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        setOpen(false);
        event.currentTarget.querySelector("button")?.focus();
      }
    }}>
      <button type="button" className="relative grid h-10 w-9 place-items-center rounded-xl text-slate-700 hover:bg-slate-100"
        aria-label={unread ? `Service notifications, ${unread} unread` : "Service notifications"}
        aria-expanded={open} aria-controls={open ? "service-notifications" : undefined}
        onClick={() => {
          setOpen(!open);
          if (!open) setRefresh((value) => value + 1);
        }}>
        <FaBell aria-hidden="true" />
        {unread > 0 && <span aria-hidden="true" className="absolute right-0 top-0 rounded-full bg-emerald-800 px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <section id="service-notifications" aria-labelledby="service-notifications-title"
          className="absolute inset-x-3 top-full mt-2 max-h-[65vh] overflow-y-auto rounded-xl border border-[var(--courtyard-border)] bg-[var(--courtyard-paper)] p-4 shadow-xl sm:left-auto sm:right-6 sm:w-96">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="service-notifications-title" className="font-serif text-lg font-bold">Service notifications</h2>
            {unread > 0 && <button type="button" className="text-sm font-semibold text-emerald-800 underline" disabled={marking}
              onClick={markRead}>{marking ? "Marking…" : "Mark all as read"}</button>}
          </div>
          {loadError && <div className="mt-3 text-sm" role="alert">
            Could not load notifications. <button type="button" className="font-semibold underline"
              onClick={() => setRefresh((value) => value + 1)}>Try again</button>
          </div>}
          {markError && <p role="alert" className="mt-2 text-sm text-red-800">Could not mark notifications as read. Try again.</p>}
          {!loadError && !feed && <p className="market-muted mt-3 text-sm" role="status">Loading notifications…</p>}
          {!loadError && feed?.items.length === 0 && <p className="market-muted mt-3 text-sm">No service notifications yet.</p>}
          {feed?.items.length > 0 && <ul className="mt-3 divide-y divide-[var(--courtyard-border)]">
            {feed.items.map((item) => {
              const target = notificationTarget(item);
              return (
              <li key={item.id}>
                <Link className="block rounded-lg p-2 text-sm hover:bg-[var(--courtyard-stone)]"
                  to={target.to} onClick={() => setOpen(false)}>
                  <span className="block font-semibold">{target.title}
                    {item.unread && <span className="ms-2 text-xs text-emerald-800">Unread</span>}
                  </span>
                  <span className="market-muted block break-words">{item.title}</span>
                </Link>
              </li>
              );
            })}
          </ul>}
        </section>
      )}
    </div>
  );
}
