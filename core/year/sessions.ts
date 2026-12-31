import { forgetLines } from "../voucher/manyStore";
import type { Firestore } from "firebase/firestore";
import { useSyncExternalStore } from "react";
import { APIError } from "@/rng-resource";
import { deviceDb } from "../device/deviceDb";
import { setBusyCheck } from "../navigation/freshVersion";
import { YearSession, deviceNames } from "./session";

/** Years opened since the app started, the latest last. Going back to one shows it as it was left. */
const years = new Map<string, YearSession>();
const MOST = 2;
const watchers = new Set<() => void>();
const told = () => watchers.forEach((run) => run());
const keyOf = (userId: string, yearId: string) => `${userId}/${yearId}`;
let listening = false;
/** Who works here, for years that are not open in this window. */
let here: { userId: string; db: Firestore } | null = null;

function listen(userId: string, db: Firestore) {
  here = { userId, db };
  if (listening || typeof window === "undefined") return;
  listening = true;
  // Windows of this browser: one that is closed tells the others that it leaves something to send.
  const line = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("rng-books");
  if (line)
    line.onmessage = () => {
      years.forEach((year) => void year.pickUp(0));
      if (here) void sendLeft(here.userId, here.db);
    };
  const back = () =>
    years.forEach((year) => {
      void year.pickUp();
      year.wake();
    });
  window.addEventListener("online", back);
  window.addEventListener("offline", () => years.forEach((year) => year.wentOffline()));
  window.addEventListener("pagehide", () => {
    years.forEach((year) => year.flush());
    if (countUnsent()) line?.postMessage("left");
  });
  document.addEventListener("visibilitychange", () => (document.hidden ? years.forEach((year) => year.flush()) : back()));
  // Safe on this device either way, but other devices would have it only at the next visit.
  window.addEventListener("beforeunload", (event) => {
    if (Array.from(years.values()).some((year) => year.atRisk || year.sending)) event.preventDefault();
  });
  setBusyCheck(() => Array.from(years.values()).some((year) => year.atRisk));
}

export function openYear(userId: string, yearId: string, db: Firestore): YearSession {
  listen(userId, db);
  const key = keyOf(userId, yearId);
  let year = years.get(key);
  // Not found last time: look again.
  if (year && !year.watched && ["missing", "error"].includes(year.getState().status) && !year.unsent) {
    year.close();
    year = undefined;
  }
  year ??= new YearSession({ userId, yearId, db, onWaiting: told });
  years.delete(key);
  years.set(key, year);
  void year.start();
  Array.from(years).forEach(([other, old]) => {
    if (years.size <= MOST || other === key || old.watched || old.unsent) return;
    old.flush();
    old.close();
    years.delete(other);
  });
  return year;
}

/** How many changes the server does not have yet, in all years. */
export const countUnsent = () => Array.from(years.values()).reduce((sum, year) => sum + year.unsent, 0);

export const useUnsent = () =>
  useSyncExternalStore(
    (run) => {
      watchers.add(run);
      return () => void watchers.delete(run);
    },
    countUnsent,
    () => 0
  );

/** Changes an earlier visit or another window left on this device: known once this is done, then sent in the background. */
export async function sendLeft(userId: string, db: Firestore) {
  listen(userId, db);
  const found = await deviceDb.read([`out/${userId}/`]);
  // One after the other: a year is only let go for the next one once it is known that nothing waits in it.
  for (const yearId of Array.from(new Set(Array.from(found.keys(), (name) => name.split("/")[2])))) {
    const open = years.get(keyOf(userId, yearId));
    if (open) {
      await open.pickUp(0);
      continue;
    }
    const year = openYear(userId, yearId, db);
    year.connect();
    await year.start();
  }
}

/** Entries that could not go into a year and wait under "Get entries back", in all years. */
export const countAside = async (userId: string) => (await deviceDb.read([`aside/${userId}/`])).size;

/** Sends what waits. False when something is still only on this device after `limit`. */
export async function allSent(userId: string, db: Firestore, limit = 8000): Promise<boolean> {
  await sendLeft(userId, db);
  years.forEach((year) => year.wake());
  const until = Date.now() + limit;
  while (countUnsent() > 0 && Date.now() < until && navigator.onLine) await new Promise((resolve) => setTimeout(resolve, 100));
  return countUnsent() === 0;
}

/** For what works on the server's books: a backup, the lock, a new year. */
export async function needAllSent(userId: string, db: Firestore) {
  if (await allSent(userId, db)) return;
  throw new APIError("Some changes are only on this device yet. Connect to the internet, wait a few seconds and try again.");
}

/** The year was written to past its session: if it is kept here, the copy follows. */
export async function refreshYear(userId: string, yearId: string, db: Firestore) {
  const { year } = deviceNames(userId, yearId);
  if (years.has(keyOf(userId, yearId)) || (await deviceDb.read([year])).size) openYear(userId, yearId, db).connect();
}

/** A deleted year leaves nothing on this device. */
export async function forgetYear(userId: string, yearId: string) {
  const key = keyOf(userId, yearId);
  years.get(key)?.close();
  years.delete(key);
  told();
  forgetLines(yearId);
  await deviceDb.write([], Object.values(deviceNames(userId, yearId)));
}

function closeAll() {
  here = null;
  years.forEach((year) => year.close());
  years.clear();
  told();
}

/** Signed out from elsewhere: the books leave this device, changes that were not sent stay. */
export async function forgetCopies() {
  closeAll();
  await deviceDb.write([], ["year/", "rows/"]);
}

/** Logged out here: everything of this person leaves the device. */
export async function forgetDevice() {
  closeAll();
  forgetLines();
  await deviceDb.clear();
}
