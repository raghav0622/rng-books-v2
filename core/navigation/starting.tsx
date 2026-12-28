"use client";

import { type PropsWithChildren, useEffect, useLayoutEffect, useSyncExternalStore } from "react";

/**
 * The start: the frame in the HTML (app/bootFrame.ts) is seen for as long as a
 * <Waiting /> is on the screen, so nothing is drawn twice before the first page.
 */
let waiting = 0;

const frame = () => document.documentElement.dataset;
/** After React has put in all that belongs together, and before the browser paints it. */
const look = () =>
  queueMicrotask(() => {
    if (waiting) delete frame().shown;
    else frame().shown = "";
  });

/** Whether a page has been seen: from then on the app's own frame stays and only its inside waits. */
export const hasStarted = () => frame().shown !== undefined;

/** Stands in the place of a page that is still coming. */
export function Waiting() {
  useLayoutEffect(() => {
    waiting += 1;
    look();
    return () => {
      waiting -= 1;
      look();
    };
  }, []);
  return null;
}

const never = () => () => undefined;

/** The app is drawn in the browser; the server sends the frame alone. */
export function InBrowser({ children }: PropsWithChildren) {
  const here = useSyncExternalStore(never, () => true, () => false);
  useEffect(look, []);
  return here ? <>{children}</> : null;
}
