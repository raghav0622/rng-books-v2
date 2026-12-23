"use client";

import { Box } from "@mui/material";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { doneProgress, usePendingPath } from "./progress";

const GIVE_UP_MS = 20000;

/** Thin grey line at the top while the next page opens. */
export function RouteProgress() {
  const pathname = usePathname();
  const pending = usePendingPath();

  // The new page is on screen.
  useEffect(() => doneProgress(), [pathname]);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(doneProgress, GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  if (!pending) return null;
  return (
    <Box
      aria-hidden
      sx={{
        position: "fixed",
        inset: "0 0 auto 0",
        height: 2.5,
        bgcolor: "#52525B",
        zIndex: 2000,
        pointerEvents: "none",
        transformOrigin: "left",
        // Runs without JavaScript, so it stays smooth while the page is being built.
        animation: "rng-route 8s cubic-bezier(.1,.8,.2,1) forwards",
        "@keyframes rng-route": { from: { transform: "scaleX(.08)" }, to: { transform: "scaleX(.94)" } },
      }}
    />
  );
}
