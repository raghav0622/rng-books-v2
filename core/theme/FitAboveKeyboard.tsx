"use client";

import { useEffect } from "react";

/**
 * Phones lay the keyboard over the page, so a window at the bottom would have
 * its buttons under it. These two values (used by the theme's dialogs) fit the
 * window into what can still be seen.
 */
export function FitAboveKeyboard() {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const page = document.documentElement;
    const { style } = page;
    const fit = () => {
      const whole = Math.max(window.innerHeight, page.clientHeight);
      if (view.scale < 1.05 && whole - view.height > 120) {
        style.setProperty("--seen-height", `${view.height}px`);
        style.setProperty("--seen-top", `${view.offsetTop}px`);
      } else {
        style.removeProperty("--seen-height");
        style.removeProperty("--seen-top");
      }
    };
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, []);
  return null;
}
