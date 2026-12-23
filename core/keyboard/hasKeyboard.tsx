"use client";

import { ReactNode, useSyncExternalStore } from "react";

/**
 * Whether to show keyboard hints. A computer has a mouse, so a keyboard too; a
 * phone or tablet has neither until a key only a real keyboard has is pressed.
 */
let seen = false;
const listeners = new Set<() => void>();
const MOUSE = "(hover: hover) and (pointer: fine)";
const REAL_KEYS = new Set(["Tab", "Escape", "Control", "Alt", "Meta", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

function subscribe(listener: () => void) {
  const mouse = window.matchMedia(MOUSE);
  const onKey = (event: KeyboardEvent) => {
    if (seen || !event.isTrusted || !REAL_KEYS.has(event.key)) return;
    seen = true;
    listeners.forEach((run) => run());
  };
  window.addEventListener("keydown", onKey, true);
  listeners.add(listener);
  mouse.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("keydown", onKey, true);
    mouse.removeEventListener("change", listener);
  };
}

export const useHasKeyboard = () =>
  useSyncExternalStore(
    subscribe,
    () => seen || window.matchMedia(MOUSE).matches,
    () => false
  );

/** Text or a key cap that is only useful with a keyboard. */
export function KeyboardOnly({ children }: { children: ReactNode }) {
  return useHasKeyboard() ? <>{children}</> : null;
}
