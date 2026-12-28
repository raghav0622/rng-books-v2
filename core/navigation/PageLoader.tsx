"use client";

import { BookSkeleton, PageSkeleton } from "@/components/Skeletons";
import { Box } from "@/components/ui";
import { ReactNode, useEffect, useState } from "react";
import { usePendingPath } from "./progress";

/** A page that opens faster than this never shows its placeholder, so nothing flickers. */
const WAIT_MS = 250;

/**
 * The one page loader: the next page's placeholder, when it takes a moment. The
 * old page stays mounted until the new one is ready.
 */
export function PageLoader({ children }: { children: ReactNode }) {
  const pending = usePendingPath();
  const [slow, setSlow] = useState<string | null>(null);

  useEffect(() => {
    if (!pending) {
      setSlow(null);
      return;
    }
    const timer = setTimeout(() => setSlow(pending), WAIT_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  const next = pending && slow ? pending : null;
  return (
    <>
      {next ? (
        <Box role="status" aria-label="Opening the page">
          {/\/(account|ledger)\/[^/]+$/.test(next) ? <BookSkeleton /> : <PageSkeleton rows={10} />}
        </Box>
      ) : null}
      <Box sx={next ? { display: "none" } : undefined}>{children}</Box>
    </>
  );
}
