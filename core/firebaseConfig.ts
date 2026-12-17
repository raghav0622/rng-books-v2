/**
 * Which Firebase project a website talks to.
 *
 * Each site sets NEXT_PUBLIC_FIREBASE_* (see .env.example). The test project
 * below is ALSO the old app's data project, so it is only used by `next dev`
 * when the variables are empty. A live build without them gets null, and the
 * app shows a setup message instead of opening the old app's data.
 */
export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
};

export const DEV_FALLBACK: FirebaseWebConfig = {
  apiKey: "AIzaSyA3ZdxorCtBNLaDQYzjJmICjqEnSyVOUz8",
  authDomain: "rng-books-test.firebaseapp.com",
  projectId: "rng-books-test",
  storageBucket: "rng-books-test.firebasestorage.app",
  messagingSenderId: "981024339411",
  appId: "1:981024339411:web:8f29cc5dc237c33d396b26",
  measurementId: "G-RX2JNG0CP4",
};

type Env = Record<string, string | undefined>;

const clean = (value: string | undefined) => (value ?? "").trim() || undefined;

export function pickFirebaseConfig(env: Env, nodeEnv: string | undefined): FirebaseWebConfig | null {
  const fromEnv = {
    apiKey: clean(env.NEXT_PUBLIC_FIREBASE_API_KEY),
    authDomain: clean(env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
    projectId: clean(env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
    storageBucket: clean(env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: clean(env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
    appId: clean(env.NEXT_PUBLIC_FIREBASE_APP_ID),
    measurementId: clean(env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID),
  };
  if (fromEnv.apiKey && fromEnv.authDomain && fromEnv.projectId && fromEnv.appId) {
    return fromEnv as FirebaseWebConfig;
  }
  return nodeEnv === "development" ? DEV_FALLBACK : null;
}
