import { useSyncExternalStore } from "react";

/** The page being opened: set the moment a link is pressed, cleared when it is on screen. */
let pending: string | null = null;
const listeners = new Set<() => void>();

function set(next: string | null) {
  if (pending === next) return;
  pending = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Path of the page being opened, or null when none is. */
export function usePendingPath() {
  return useSyncExternalStore(subscribe, () => pending, () => null);
}

/** Notes that `href` is opening, when it is another page than the one open. */
export function startProgress(href: string) {
  if (typeof window === "undefined") return;
  try {
    const next = new URL(href, window.location.href);
    if (next.origin !== window.location.origin) return;
    // Pressed another link and then the page already open: nothing is opening.
    set(next.pathname === window.location.pathname ? null : next.pathname);
  } catch {
    // Not an address: nothing to show.
  }
}

export function doneProgress() {
  set(null);
}
