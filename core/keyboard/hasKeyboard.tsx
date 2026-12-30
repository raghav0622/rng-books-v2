"use client";

import { ReactNode, useSyncExternalStore } from "react";
import { mouse } from "./mouse";

const no = () => false;

/** Whether one can type here, in a small window too. */
export const useHasMouse = () => useSyncExternalStore(mouse.subscribe, mouse.seen, no);

/**
 * Whether to show keyboard hints: only where there is a mouse and a wide
 * screen. A phone's on-screen keyboard sends arrow and Tab keys too, so a key
 * press says nothing; the shortcuts themselves work everywhere.
 */
const WIDE = "(min-width: 900px)";

function subscribe(listener: () => void) {
  const wide = window.matchMedia(WIDE);
  const stop = mouse.subscribe(listener);
  wide.addEventListener("change", listener);
  return () => {
    stop();
    wide.removeEventListener("change", listener);
  };
}

export const useHasKeyboard = () => useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches && mouse.seen(), no);

/** Text or a key cap that is only useful with a keyboard. */
export function KeyboardOnly({ children }: { children: ReactNode }) {
  return useHasKeyboard() ? <>{children}</> : null;
}
