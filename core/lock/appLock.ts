"use client";

import { useSyncExternalStore } from "react";

/**
 * Keeps someone who holds an unlocked phone out of the books: the app asks for
 * the device's own fingerprint, face or PIN (WebAuthn) before it shows them.
 * All of it stays on this device. It hides the books, it does not encrypt them.
 */
const KEY = "rng-books:app-lock";
/** When the app was last in use here; "0" after Lock now. */
const SEEN = "rng-books:app-lock-seen";
const MINUTE = 60 * 1000;

type Saved = {
  /** The key made in the device's lock when this was turned on. */
  keyId: string;
  /** Minutes away before it asks again; 0 is every time. */
  after: number;
};
export type AppLock = Saved & {
  locked: boolean;
  /** Locked with Lock now: it must not ask for the finger the moment it was put away. */
  byHand: boolean;
  /** Away right now: the books are covered, so coming back never flashes them. */
  covered: boolean;
};

/* ---------- what is known ---------- */

let current: AppLock | null | undefined;
const listeners = new Set<() => void>();

const load = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
};
const seen = () => store(SEEN, String(Date.now()));

function saved(): Saved | null {
  try {
    const found = JSON.parse(load(KEY) ?? "null");
    return found?.keyId ? found : null;
  } catch {
    return null;
  }
}

function awayTooLong(after: number) {
  const away = Date.now() - Number(load(SEEN) ?? 0);
  // Less than no time: the clock was turned back.
  return away < 0 || away >= after * MINUTE;
}

function set(next: AppLock | null) {
  current = next;
  listeners.forEach((run) => run());
}

/** Null when the lock is not turned on. */
export function appLock(): AppLock | null {
  if (current === undefined) {
    const found = saved();
    current = found && { ...found, locked: awayTooLong(found.after), byHand: false, covered: false };
  }
  return current;
}

export const useAppLock = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    appLock,
    () => null
  );

/* ---------- when it locks ---------- */

/** The app went out of sight. */
export function leave() {
  const lock = appLock();
  // Already locked: the device's own window over the lock screen is not leaving.
  if (!lock || lock.locked) return;
  seen();
  set({ ...lock, covered: true });
}

/** The app is on the screen again. */
export function comeBack() {
  const lock = appLock();
  if (lock?.covered) set({ ...lock, covered: false, locked: awayTooLong(lock.after) });
}

/** Called a few times a minute while the app is on the screen: a phone may stop it without a word. */
export function stillInUse() {
  const lock = appLock();
  if (!lock || lock.locked || lock.covered) return;
  // Nothing called it for that long: the computer slept with the app open.
  if (awayTooLong(Math.max(lock.after, 1))) set({ ...lock, locked: true });
  else seen();
}

export function lockNow() {
  const lock = appLock();
  if (!lock) return;
  store(SEEN, "0");
  set({ ...lock, locked: true, byHand: true });
}

/** Another window of the app changed something (the browser's "storage" event). */
export function otherWindow({ key, newValue }: Pick<StorageEvent, "key" | "newValue">) {
  const lock = appLock();
  if (key === SEEN && newValue === "0" && lock) set({ ...lock, locked: true });
  if (key !== KEY) return;
  const found = saved();
  set(found && { locked: false, byHand: false, covered: false, ...lock, ...found });
}

/* ---------- the device's own lock ---------- */

const random = (length: number) => crypto.getRandomValues(new Uint8Array(length));
const toText = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...Array.from(new Uint8Array(bytes))));
const toBytes = (text: string) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
/** The device says in its answer whether it checked the person, or only that someone was there. */
const checked = (data: ArrayBuffer) => (new Uint8Array(data)[32] & 4) !== 0;

/** Whether this device has a fingerprint, face or PIN that a web app may ask for. */
export async function canLock(): Promise<boolean> {
  if (typeof PublicKeyCredential === "undefined") return false;
  return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false);
}

async function makeKey(): Promise<string | null> {
  const made = (await navigator.credentials.create({
    publicKey: {
      rp: { name: "RNG Books" },
      // Shown in the device's own list of keys: nothing about the person.
      user: { id: random(16), name: "RNG Books", displayName: "App lock" },
      challenge: random(32),
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: MINUTE,
    },
  })) as PublicKeyCredential | null;
  const data = (made?.response as AuthenticatorAttestationResponse | undefined)?.getAuthenticatorData?.();
  return made && (!data || checked(data)) ? toText(made.rawId) : null;
}

async function askKey(keyId: string, signal: AbortSignal): Promise<boolean> {
  const answer = (await navigator.credentials.get({
    signal,
    publicKey: {
      challenge: random(32),
      allowCredentials: [{ type: "public-key", id: toBytes(keyId), transports: ["internal"] }],
      userVerification: "required",
      timeout: MINUTE,
    },
  })) as PublicKeyCredential | null;
  return !!answer && checked((answer.response as AuthenticatorAssertionResponse).authenticatorData);
}

/* ---------- what the person does ---------- */

/** Asks for the finger once, so it is known to work. False: nothing was turned on. */
export async function turnOnLock(): Promise<boolean> {
  const keyId = await makeKey().catch(() => null);
  if (!keyId) return false;
  const lock = { keyId, after: 1 };
  store(KEY, JSON.stringify(lock));
  seen();
  set({ ...lock, locked: false, byHand: false, covered: false });
  return true;
}

export function turnOffLock() {
  store(KEY, null);
  store(SEEN, null);
  set(null);
}

export function askAgainAfter(minutes: number) {
  const lock = appLock();
  if (!lock) return;
  store(KEY, JSON.stringify({ keyId: lock.keyId, after: minutes }));
  set({ ...lock, after: minutes });
}

/** The person showed who they are: here with the device's lock, or on the lock screen with the password. */
export function openLock() {
  const lock = appLock();
  if (!lock) return;
  seen();
  set({ ...lock, locked: false, byHand: false, covered: false });
}

let asking: AbortController | null = null;
/** A device may drop its question without an answer, so a new one takes the place of the last. */
export async function unlock(): Promise<boolean> {
  const lock = appLock();
  if (!lock) return true;
  asking?.abort();
  asking = new AbortController();
  const right = await askKey(lock.keyId, asking.signal).catch(() => false);
  if (right) openLock();
  return right;
}
