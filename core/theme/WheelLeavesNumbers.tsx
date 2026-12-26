"use client";

import { useEffect } from "react";

/**
 * Browsers change a number box by the mouse wheel while the cursor is in it:
 * scrolling over an amount made ₹5,000 into ₹4,999. The box is left first, so
 * the wheel scrolls the page and the amount stays.
 */
export function WheelLeavesNumbers() {
  useEffect(() => {
    const leave = (event: WheelEvent) => {
      const box = event.target;
      if (box instanceof HTMLInputElement && box.type === "number" && box === document.activeElement) {
        box.blur();
      }
    };
    document.addEventListener("wheel", leave, { capture: true, passive: true });
    return () => document.removeEventListener("wheel", leave, { capture: true });
  }, []);
  return null;
}
