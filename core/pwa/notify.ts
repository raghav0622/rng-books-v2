"use client";

import dayjs from "dayjs";
import { useSyncExternalStore } from "react";
import { Reminder, dailyReminders } from "./reminders";

const KEY = "rng-books:notifications";
const WORKED = "rng-books:last-work-day";

export type NotifySettings = {
  monthly: boolean;
  daily: boolean;
  /** "20:00" on this device's clock. */
  dailyAt: string;
  /** Reports and offline changes that finish while the app is in the background. */
  background: boolean;
};
const DEFAULTS: NotifySettings = { monthly: true, daily: false, dailyAt: "20:00", background: true };

const listeners = new Set<() => void>();
let current: NotifySettings | null = null;

function read(): NotifySettings {
  if (current) return current;
  try {
    current = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    current = DEFAULTS;
  }
  return current!;
}

export const useNotifySettings = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    read,
    () => DEFAULTS
  );

export type NotifyState = "on" | "off" | "blocked" | "none";

/** Whether this browser can show notifications, and whether it may. */
export function notifyState(): NotifyState {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) return "none";
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" ? "on" : "off";
}

/** Never waits forever: without a service worker (development) there is none to be ready. */
export async function serviceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator) || !(await navigator.serviceWorker.getRegistration())) return null;
  return navigator.serviceWorker.ready;
}

async function send(message: object) {
  (await serviceWorker())?.active?.postMessage(message);
}

let timer = 0;
const next = new Map<string, number[]>();
/** While the app is open the reminder comes on the minute. */
function wakeForNext() {
  window.clearTimeout(timer);
  const now = Date.now();
  const at = Math.min(...Array.from(next.values()).flat().filter((time) => time > now));
  if (!Number.isFinite(at)) return;
  timer = window.setTimeout(() => {
    void send({ type: "check" });
    wakeForNext();
  }, Math.min(at - now + 500, 6 * 60 * 60 * 1000));
}

/** Replaces the reminders of one kind (a company's repeating entries, the daily one). */
export function setReminders(scope: string, items: Reminder[]) {
  next.set(scope, items.map((item) => item.at));
  wakeForNext();
  return send({ type: "reminders", scope, items });
}

export function checkReminders() {
  return send({ type: "check" });
}

const workedOn = () => {
  try {
    return localStorage.getItem(WORKED);
  } catch {
    return null;
  }
};

export function refreshDaily() {
  if (notifyState() !== "on") return;
  const settings = read();
  // A time already past today is for tomorrow, not for this moment.
  const items = settings.daily
    ? dailyReminders(settings.dailyAt, workedOn(), new Date()).filter((item) => item.at > Date.now() - 60 * 60 * 1000)
    : [];
  void setReminders("daily", items);
}

/** Called after every change to the books: no "any entries today?" on such a day. */
export function noteWorkToday() {
  const today = dayjs().format("YYYY-MM-DD");
  if (typeof window === "undefined" || workedOn() === today) return;
  try {
    localStorage.setItem(WORKED, today);
  } catch {}
  refreshDaily();
}

export function saveNotifySettings(change: Partial<NotifySettings>) {
  current = { ...read(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {}
  listeners.forEach((run) => run());
  if (change.monthly === false) {
    Array.from(next.keys()).filter((scope) => scope.startsWith("monthly")).forEach((scope) => next.delete(scope));
    void send({ type: "forget", scope: "monthly" });
    setBadge(0);
  }
  refreshDaily();
}

/** Signed out: this device must not remind of someone else's books. */
export function forgetReminders() {
  next.clear();
  window.clearTimeout(timer);
  setBadge(0);
  return send({ type: "forget", scope: "" });
}

/** The small number on the installed app's icon. */
export function setBadge(count: number) {
  const app = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  (count ? app.setAppBadge?.(count) : app.clearAppBadge?.())?.catch(() => undefined);
}

/** Asks the browser, then lets it wake the app for reminders where it can. */
export async function allowNotifications(): Promise<NotifyState> {
  if (notifyState() === "none") return "none";
  await Notification.requestPermission();
  // A new object, so everything that looks at the settings looks again.
  current = { ...read() };
  listeners.forEach((run) => run());
  if (notifyState() === "on") {
    refreshDaily();
    void wakeInBackground();
  }
  return notifyState();
}

/** Chrome and Edge wake an installed app now and then, even when it is closed. */
export async function wakeInBackground() {
  try {
    const registration = (await serviceWorker()) as
      | (ServiceWorkerRegistration & { periodicSync?: { register: (tag: string, options: object) => Promise<void> } })
      | null;
    await registration?.periodicSync?.register("reminders", { minInterval: 60 * 60 * 1000 });
  } catch {
    // Not installed, or this browser has no such thing: reminders come while the app is open.
  }
}

export async function showNow(title: string, body: string, url = "/") {
  const registration = await serviceWorker();
  if (!registration || notifyState() !== "on") return false;
  await registration.showNotification(title, { body, icon: "/icon-192.png", badge: "/badge-96.png", tag: title, data: { url } } as NotificationOptions);
  return true;
}

/** Tells about something that finished, only when the person is not looking at the app. */
export function notifyIfAway(title: string, body: string) {
  if (typeof document === "undefined" || !document.hidden || !read().background) return;
  void showNow(title, body, window.location.pathname);
}
