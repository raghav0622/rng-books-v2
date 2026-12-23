"use client";

import { useEffect } from "react";
import { useRouter } from "../navigation/useRouter";
import { markStale } from "../navigation/freshVersion";
import { checkReminders, notifyState, refreshDaily, wakeInBackground } from "./notify";
import { readLastYear } from "../company/lastYear";
import { isInstalled } from "../layout/InstallApp";

const BUILD = process.env.NEXT_PUBLIC_BUILD ?? "";
const LOOK_AGAIN = 20 * 60 * 1000;
const RELOADED = "rng-books:reloaded-at";

/** The pages worth having offline: one of each kind opens every other of that kind. */
export function pagesToKeep(lastYear: string | null): string[] {
  const pages = ["/", "/docs"];
  if (!lastYear) return pages;
  const base = `/company/${lastYear}`;
  const sections = ["", "/accounts", "/accounts/transfers", "/ledgers", "/groups", "/transactions", "/monthly", "/parties", "/check"];
  // Any id will do for the book pages; the service worker puts the right one in.
  return [...pages, ...sections.map((section) => base + section), `${base}/account/any-account-page`, `${base}/ledger/any-ledger-page`];
}

/** Starts the service worker, keeps the app whole offline, and looks for new versions. */
export function PwaRunner() {
  const router = useRouter();

  useEffect(() => {
    // `next dev` changes its files all the time: no service worker there.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let looked = Date.now();
    let stop = false;

    const saveApp = async () => {
      const registration = await navigator.serviceWorker.ready;
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      if (stop || !navigator.onLine || (saveData && !isInstalled())) return;
      registration.active?.postMessage({ type: "save-app", pages: pagesToKeep(readLastYear()) });
    };
    const look = async () => {
      if (document.hidden) return;
      void checkReminders();
      if (!navigator.onLine || Date.now() - looked < LOOK_AGAIN) return;
      looked = Date.now();
      const live = await fetch("/version", { cache: "no-store" })
        .then((response) => (response.ok ? response.text() : ""))
        .catch(() => "");
      if (live && live !== BUILD) markStale();
    };
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "open" && typeof event.data.url === "string") router.push(event.data.url);
    };
    // A part of the old version is gone from the server: load the new one, once.
    const onLost = (error: unknown) => {
      const text = `${(error as Error)?.name} ${(error as Error)?.message}`;
      if (!/ChunkLoadError|Loading chunk|dynamically imported module/i.test(text) || !navigator.onLine) return;
      const last = Number(sessionStorage.getItem(RELOADED) ?? 0);
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem(RELOADED, String(Date.now()));
      window.location.reload();
    };
    const onError = (event: ErrorEvent) => onLost(event.error);
    const onRejection = (event: PromiseRejectionEvent) => onLost(event.reason);

    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(BUILD)}`, { updateViaCache: "none" }).catch(() => undefined);
    // After the first screen: saving the app must not slow it down.
    const later = window.setTimeout(saveApp, 6000);
    navigator.serviceWorker.addEventListener("message", onMessage);
    document.addEventListener("visibilitychange", look);
    window.addEventListener("focus", look);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    if (notifyState() === "on") {
      refreshDaily();
      void wakeInBackground();
    }
    // Ask the browser not to clear the books kept for offline use.
    if (isInstalled()) void navigator.storage?.persist?.().catch(() => false);
    return () => {
      stop = true;
      window.clearTimeout(later);
      navigator.serviceWorker.removeEventListener("message", onMessage);
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, [router]);

  return null;
}
