"use client";

import { ReactNode, useSyncExternalStore } from "react";

/**
 * Whether to show keyboard hints: only where there is a mouse and a wide
 * screen. A phone's on-screen keyboard sends arrow and Tab keys too, so a key
 * press says nothing; the shortcuts themselves work everywhere.
 */
const COMPUTER = "(hover: hover) and (pointer: fine) and (min-width: 900px)";

function subscribe(listener: () => void) {
  const computer = window.matchMedia(COMPUTER);
  computer.addEventListener("change", listener);
  return () => computer.removeEventListener("change", listener);
}

export const useHasKeyboard = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(COMPUTER).matches,
    () => false
  );

/** Text or a key cap that is only useful with a keyboard. */
export function KeyboardOnly({ children }: { children: ReactNode }) {
  return useHasKeyboard() ? <>{children}</> : null;
}
