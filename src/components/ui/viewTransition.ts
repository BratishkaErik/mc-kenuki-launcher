import { flushSync } from "react-dom";

/**
 * Runs a state update inside the browser View Transitions API when supported.
 * Preserves live backdrop-filter blur on cards without mid-transition flashes.
 */
export function runViewTransition(update: () => void): void {
  const doc = typeof document !== "undefined" ? (document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  }) : undefined;

  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!doc?.startViewTransition || prefersReduced) {
    update();
    return;
  }

  doc.startViewTransition(() => {
    flushSync(update);
  });
}
