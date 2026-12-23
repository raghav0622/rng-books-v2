"use client";

import { Box } from "@mui/material";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { doneProgress, onProgress, startProgress } from "./progress";

/** Thin grey line at the top while the next page opens. */
export function RouteProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef(false);

  useEffect(() => {
    const stopTimers = () => {
      if (timer.current) clearInterval(timer.current);
      if (hide.current) clearTimeout(hide.current);
      timer.current = null;
      hide.current = null;
    };
    const off = onProgress((state) => {
      if (state === "start") {
        if (running.current) return;
        running.current = true;
        stopTimers();
        setVisible(true);
        setWidth(12);
        // Creep towards 90% until the page is ready; give up after 15 s.
        let ticks = 0;
        timer.current = setInterval(() => {
          ticks += 1;
          setWidth((w) => (w < 90 ? w + (90 - w) * 0.08 : w));
          if (ticks > 75) doneProgress();
        }, 200);
        return;
      }
      if (!running.current) return;
      running.current = false;
      stopTimers();
      setWidth(100);
      hide.current = setTimeout(() => {
        setVisible(false);
        setWidth(0);
      }, 250);
    });

    // Plain links: start on click, before Next loads the page.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a");
      if (!anchor || !anchor.href || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      startProgress(anchor.href);
    };
    const onPop = () => startProgress();
    document.addEventListener("click", onClick);
    window.addEventListener("popstate", onPop);
    return () => {
      off();
      stopTimers();
      document.removeEventListener("click", onClick);
      window.removeEventListener("popstate", onPop);
    };
  }, []);

  // The new page is on screen.
  useEffect(() => {
    doneProgress();
  }, [pathname, search]);

  return (
    <Box
      aria-hidden
      sx={{
        position: "fixed",
        top: 0,
        left: 0,
        height: 2.5,
        width: `${width}%`,
        bgcolor: "#52525B",
        zIndex: 2000,
        opacity: visible ? 1 : 0,
        transition: "width 200ms ease, opacity 250ms ease",
        pointerEvents: "none",
        boxShadow: "0 0 6px rgba(82,82,91,.5)",
      }}
    />
  );
}
