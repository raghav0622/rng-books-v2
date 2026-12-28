"use client";

import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { pickFirebaseConfig } from "./firebaseConfig";

// NEXT_PUBLIC_* values are inlined at build time only when written out in full.
const config = pickFirebaseConfig(
  {
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
  },
  process.env.NODE_ENV
);

/** False when the site was built without its Firebase project. */
export const hasFirebase = !!config;

type Firebase = { app: FirebaseApp; auth: Auth; db: Firestore };
let made: Firebase | null = null;

/** The app's one connection to Firebase, made when it is first asked for. */
export function firebase(): Firebase {
  if (!config) throw new Error("Firebase project is not set");
  if (made) return made;
  const app = initializeApp(config);
  made = { app, auth: signInOf(app), db: firestoreOf(app) };
  return made;
}

/**
 * Sign-in with email and password only. `getAuth` would also get the windows of
 * Google sign-in ready, which on a phone loads a page of Google's at every start.
 */
function signInOf(app: FirebaseApp) {
  try {
    return initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
  } catch {
    // Made before (hot reload).
    return getAuth(app);
  }
}

/** Firestore keeps its own copy too: for the companies, and for changes made without internet. */
function firestoreOf(app: FirebaseApp) {
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    // Made before (hot reload), or a browser that keeps nothing.
    return getFirestore(app);
  }
}

export const useFirebaseApp = () => firebase().app;
export const useAuth = () => firebase().auth;
export const useFirestore = () => firebase().db;
