"use client";

import { useRouter as useNextRouter } from "next/navigation";
import { useMemo } from "react";
import { openFresh } from "./freshVersion";
import { startProgress } from "./progress";

/** next/navigation's router, but push and replace show the top progress line. */
export function useRouter(): ReturnType<typeof useNextRouter> {
  const router = useNextRouter();
  return useMemo(
    () => ({
      ...router,
      push: (href, options) => {
        startProgress(href);
        if (!openFresh(href)) router.push(href, options);
      },
      replace: (href, options) => {
        startProgress(href);
        router.replace(href, options);
      },
    }),
    [router]
  );
}
