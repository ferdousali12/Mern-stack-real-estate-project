import { useEffect, useMemo, useState } from "react";

const KEY_PREFIX = "aashiana.onboarding.";

const readState = (role) => {
  if (typeof window === "undefined") return { done: [], dismissed: false };

  try {
    const raw = window.localStorage.getItem(`${KEY_PREFIX}${role}`);
    if (!raw) return { done: [], dismissed: false };
    const parsed = JSON.parse(raw);
    return {
      done: Array.isArray(parsed?.done) ? parsed.done : [],
      dismissed: Boolean(parsed?.dismissed),
    };
  } catch {
    return { done: [], dismissed: false };
  }
};

const writeState = (role, state) => {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      `${KEY_PREFIX}${role}`,
      JSON.stringify(state),
    );
  } catch {
    // Onboarding is a helper, never a blocker.
  }
};

/**
 * Dismissible, per-role setup checklist. Steps can be completed by clicking
 * them or automatically when the dashboard already shows the work is done.
 */
export function useOnboarding(role, steps) {
  const [state, setState] = useState(() => readState(role));

  const update = (next) => {
    setState(next);
    writeState(role, next);
  };

  const autoKeys = steps
    .filter((step) => step.auto)
    .map((step) => step.key)
    .join("|");

  useEffect(() => {
    if (!autoKeys) return;
    const missing = autoKeys
      .split("|")
      .filter((key) => !state.done.includes(key));
    if (missing.length === 0) return;
    update({ ...state, done: [...state.done, ...missing] });
    // Only re-run when the automatic completion changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoKeys]);

  const done = useMemo(() => new Set(state.done), [state.done]);
  const completedCount = steps.filter((step) => done.has(step.key)).length;

  return {
    steps: steps.map((step) => ({ ...step, done: done.has(step.key) })),
    doneCount: completedCount,
    total: steps.length,
    dismissed: state.dismissed,
    dismiss: () => update({ ...state, dismissed: true }),
    markDone: (key) =>
      update({
        ...state,
        done: [...new Set([...state.done, key])],
      }),
  };
}
