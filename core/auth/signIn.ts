import { onAuthStateChanged, type Auth } from "firebase/auth";
import { doc, onSnapshot, type Firestore } from "firebase/firestore";
import { useSyncExternalStore } from "react";
import { forgetCompanies } from "../company/list";
import { deviceDb } from "../device/deviceDb";
import { forgetCopies } from "../year/sessions";
import type { User } from "./_schema";

/**
 * Who uses the app. The person of the last visit is known at once, so the books
 * on this device open without waiting; `confirmed` comes when Firebase has
 * checked the sign-in with its server. Nobody and confirmed is the login page.
 */
export type SignIn = { person: User | null; confirmed: boolean };

const KEY = "rng-books:person";
const NOBODY: SignIn = { person: null, confirmed: false };

let now = NOBODY;
const watchers = new Set<() => void>();
const tell = (next: SignIn) => {
  now = next;
  watchers.forEach((run) => run());
};

function known(): User | null {
  try {
    const person = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return person?.id ? person : null;
  } catch {
    return null;
  }
}

function remember(person: User) {
  try {
    localStorage.setItem(KEY, JSON.stringify(person));
  } catch {
    // The next visit asks the server first, as on a new device.
  }
}

export function forgetPerson() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

/** Nothing of this person's books stays, but what was not sent yet waits for their next sign-in. */
function leave() {
  forgetPerson();
  forgetCompanies();
  void forgetCopies().then(() => deviceDb.write([], ["companies"]));
}

/** Starts with the person of the last visit and follows what Firebase says from then on. */
export function followSignIn(auth: Auth, db: Firestore): () => void {
  tell({ person: known(), confirmed: false });
  let stopProfile = () => {};
  const stop = onAuthStateChanged(auth, (account) => {
    stopProfile();
    if (account && account.uid === now.person?.id) return tell({ person: now.person, confirmed: true });
    if (now.person) leave();
    if (!account) return tell({ person: null, confirmed: true });

    // Signed in this moment: the profile is read once, and known from then on.
    if (now.person) tell(NOBODY);
    let done = false;
    const stopReading = onSnapshot(
      doc(db, "user", account.uid),
      (snap) => {
        const person = snap.data() as User | undefined;
        // Just signed up: it is being written.
        if (!person?.id) return tell({ person: null, confirmed: true });
        done = true;
        stopProfile();
        remember(person);
        tell({ person, confirmed: true });
      },
      () => tell({ person: null, confirmed: true })
    );
    stopProfile = () => stopReading();
    if (done) stopProfile();
  });
  return () => {
    stop();
    stopProfile();
  };
}

export const getSignIn = () => now;
const subscribe = (run: () => void) => {
  watchers.add(run);
  return () => void watchers.delete(run);
};
export const useSignIn = () => useSyncExternalStore(subscribe, getSignIn, () => NOBODY);
