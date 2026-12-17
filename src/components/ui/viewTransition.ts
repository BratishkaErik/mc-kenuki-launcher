import { flushSync } from "react-dom";

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

export interface ThemeBroadcastMeta {
  kind: "theme" | "palette";
  screenX: number;
  screenY: number;
}

/**
 * Converts local viewport coordinates into desktop-space logical coordinates
 * accounting for native window titlebar chrome height when present.
 */
export function toScreenOrigin(origin?: { x: number; y: number }): {
  screenX: number;
  screenY: number;
} {
  if (typeof window === "undefined") return { screenX: 0, screenY: 0 };
  const chromeTop = Math.max(0, window.outerHeight - window.innerHeight);
  return {
    screenX: window.screenX + (origin?.x ?? window.innerWidth / 2),
    screenY: window.screenY + chromeTop + (origin?.y ?? window.innerHeight / 2),
  };
}

/**
 * Converts desktop-space logical coordinates back into local viewport coordinates.
 */
export function toLocalOrigin(screenX: number, screenY: number): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  const chromeTop = Math.max(0, window.outerHeight - window.innerHeight);
  return {
    x: screenX - window.screenX,
    y: screenY - window.screenY - chromeTop,
  };
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Runs a state update inside the browser View Transitions API when supported.
 * Preserves live backdrop-filter blur on cards without mid-transition flashes.
 */
export function runViewTransition(update: () => void): void {
  const doc = typeof document !== "undefined" ? (document as ViewTransitionDoc) : undefined;
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }

  doc.startViewTransition(() => {
    flushSync(update);
  });
}

/**
 * Runs a directional screen navigation transition with synchronized Titlebar slots
 * (titlebar-left, titlebar-context, titlebar-chrome) and page-stage.
 */
export function runScreenTransition(
  direction: "forward" | "back",
  update: () => void,
): void {
  const doc = typeof document !== "undefined" ? (document as ViewTransitionDoc) : undefined;
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }

  doc.documentElement.setAttribute("data-screen-transition", direction);
  const transition = doc.startViewTransition(() => {
    flushSync(update);
  });

  transition.finished.finally(() => {
    doc.documentElement.removeAttribute("data-screen-transition");
  });
}

/**
 * Track 1 (Palette / Atmosphere): crisp circular clip-path reveal from the clicked button (420ms).
 */
export function runThemeRevealTransition(
  origin: { x: number; y: number } | undefined,
  update: () => void,
): void {
  const doc = typeof document !== "undefined" ? (document as ViewTransitionDoc) : undefined;
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  const endRadius = Math.hypot(
    Math.max(Math.abs(x), Math.abs(window.innerWidth - x)),
    Math.max(Math.abs(y), Math.abs(window.innerHeight - y)),
  );

  doc.documentElement.setAttribute("data-theme-transition", "reveal");
  const transition = doc.startViewTransition(() => {
    flushSync(update);
  });

  transition.ready
    .then(() => {
      doc.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 420,
          easing: "cubic-bezier(0.25, 1, 0.5, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => {});

  transition.finished.finally(() => {
    doc.documentElement.removeAttribute("data-theme-transition");
  });
}

/**
 * Track 2 (Light <-> Dark Theme): smooth feathered wave (520ms) tailored for comfortable luminance adaptation.
 */
export function runThemeModeTransition(
  origin: { x: number; y: number } | undefined,
  update: () => void,
): void {
  const doc = typeof document !== "undefined" ? (document as ViewTransitionDoc) : undefined;
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }

  const root = doc.documentElement;
  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  root.style.setProperty("--theme-wave-x", `${x}px`);
  root.style.setProperty("--theme-wave-y", `${y}px`);
  root.setAttribute("data-theme-transition", "wave");

  const transition = doc.startViewTransition(() => {
    flushSync(update);
  });

  transition.finished.finally(() => {
    root.removeAttribute("data-theme-transition");
    root.style.removeProperty("--theme-wave-x");
    root.style.removeProperty("--theme-wave-y");
  });
}

/**
 * Runs a calm crossfade in passive/background windows when another window changes theme.
 */
export function runPassiveThemeTransition(update: () => void): void {
  const doc = typeof document !== "undefined" ? (document as ViewTransitionDoc) : undefined;
  if (!doc?.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }

  const root = doc.documentElement;
  root.setAttribute("data-theme-transition", "crossfade");
  const transition = doc.startViewTransition(() => {
    flushSync(update);
  });

  transition.finished.finally(() => {
    root.removeAttribute("data-theme-transition");
  });
}
