"use client";

import { useEffect } from "react";
import { useRouter } from "../navigation/useRouter";
import { markStale } from "../navigation/freshVersion";
import { checkReminders, notifyState, refreshDaily, wakeInBackground } from "./notify";
import { isInstalled } from "../layout/InstallApp";

const BUILD = process.env.NEXT_PUBLIC_BUILD ?? "";
const LOOK_AGAIN = 20 * 60 * 1000;
const RELOADED = "rng-books:reloaded-at";

/** Starts the service worker, keeps the app whole offline, and looks for new versions. */
export function PwaRunner() {
  const router = useRouter();

  useEffect(() => {
    // `next dev` changes its files all the time: no service worker there.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const workers = navigator.serviceWorker;
    let looked = Date.now();
    let stop = false;

    const start = async () => {
      await workers.register("/sw.js", { updateViaCache: "none" }).catch(() => undefined);
      const { active } = await workers.ready;
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      if (stop || !navigator.onLine || (saveData && !isInstalled())) return;
      active?.postMessage({ type: "save-app" });
    };
    // The browser looks for a new version at every opening; this is for a window that stays open.
    const look = () => {
      if (document.hidden) return;
      void checkReminders();
      if (!navigator.onLine || Date.now() - looked < LOOK_AGAIN) return;
      looked = Date.now();
      void workers.getRegistration().then((registration) => registration?.update()).catch(() => undefined);
    };
    const onMessage = ({ data }: MessageEvent) => {
      if (data?.type === "open" && typeof data.url === "string") router.push(data.url);
      // Another version is ready on this device: the next page change opens it.
      if (data?.type === "version" && data.build !== BUILD) markStale();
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

    // After the first screen: saving the app must not slow it down.
    const later = window.setTimeout(start, 6000);
    workers.addEventListener("message", onMessage);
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
      workers.removeEventListener("message", onMessage);
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, [router]);

  return null;
}
