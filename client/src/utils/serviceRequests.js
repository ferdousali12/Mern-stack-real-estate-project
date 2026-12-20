import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { friendlyErrorMessage } from "./errors.js";

export const REQUEST_STATUS = {
  open: "Open", quoted: "Quotes available", accepted: "Provider assigned", done: "Completed", cancelled: "Cancelled",
};

export function formatQuoteAmount(amount, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    currencyDisplay: "code",
    minimumFractionDigits: 2,
    maximumFractionDigits: 20,
  }).format(amount);
}

export async function serviceRequestJson(path, { method = "GET", body, signal } = {}) {
  const response = await fetch(path, {
    method, signal,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Could not complete the request");
  return data;
}

export function useServiceData(path) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    serviceRequestJson(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, version, data });
      })
      .catch((err) => {
        if (!controller.signal.aborted) setResult({ path, version, error: friendlyErrorMessage(err) });
      });
    return () => controller.abort();
  }, [path, version]);
  const current = result?.path === path && result.version === version ? result : null;
  return { ...current, loading: !current, reload: () => setVersion((value) => value + 1) };
}


export function useServiceNotificationTarget(prefix, ready) {
  const { hash, key } = useLocation();
  const focusedKey = useRef(null);
  useEffect(() => {
    if (!ready || !hash.startsWith("#" + prefix) || focusedKey.current === key) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    focusedKey.current = key;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  }, [hash, key, prefix, ready]);
}
