import { useLayoutEffect, useRef } from "react";
import { scrollPlace } from "./address";
import { doneProgress } from "./progress";

/** Once the page for `path` is drawn: top of the page, or where it was left for Back. */
export function usePageShown(path: string) {
  const before = useRef(path);
  useLayoutEffect(() => {
    doneProgress();
    // The help page has links to its own parts; there the browser keeps the place.
    window.history.scrollRestoration = path === "/docs" ? "auto" : "manual";
    if (before.current === path) return;
    before.current = path;
    window.scrollTo(0, scrollPlace());
  }, [path]);
}
