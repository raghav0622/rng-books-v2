/** A tiny page-change progress line: start on navigation, done when the page changes. */
type Listener = (state: "start" | "done") => void;
const listeners = new Set<Listener>();

export function onProgress(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Starts the line when `href` leads to another page than the one open. */
export function startProgress(href?: string) {
  if (typeof window === "undefined") return;
  if (href) {
    try {
      const next = new URL(href, window.location.href);
      if (next.origin !== window.location.origin) return;
      if (next.pathname === window.location.pathname && next.search === window.location.search) return;
    } catch {
      return;
    }
  }
  listeners.forEach((listener) => listener("start"));
}

export function doneProgress() {
  listeners.forEach((listener) => listener("done"));
}
