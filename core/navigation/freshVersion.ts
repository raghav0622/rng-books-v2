/**
 * A new version is taken by loading the next page whole instead of inside the
 * open app. Nobody is asked, and nothing being typed is lost.
 */
let stale = false;
let busy: () => boolean = () => false;

export const markStale = () => {
  stale = true;
};
/** The open year tells whether a change is still being sent. */
export const setBusyCheck = (check: () => boolean) => {
  busy = check;
};

/** Loads `href` fresh and returns true when a new version waits and nothing is unsaved. */
export function openFresh(href: string): boolean {
  if (!stale || busy() || !navigator.onLine) return false;
  window.location.assign(href);
  return true;
}
