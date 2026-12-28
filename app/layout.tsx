"use client";

import { pickFirebaseConfig } from "@/core/firebaseConfig";
import { getAuth } from "firebase/auth";
import {
  Firestore,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

import { AppShellSkeleton } from "@/components/Skeletons";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import React, { PropsWithChildren, Suspense } from "react";
import {
  AuthProvider,
  FirebaseAppProvider,
  FirestoreProvider,
  useFirebaseApp,
  useFirestoreDocData,
  useSigninCheck,
} from "reactfire";

import {
  LayoutProvider,
  LoginPage,
  ThemeRegistry,
  UserProvider,
} from "@/core";
import { User } from "@/core/auth/_schema";
import { INSTALL_SCRIPT } from "@/core/layout/InstallApp";
import { AppLockGate } from "@/core/lock/AppLockGate";
import { PwaRunner } from "@/core/pwa/PwaRunner";
import { useUserResource } from "@/core/resources";
import { RouteProgress } from "@/core/navigation/RouteProgress";

/** Draw the app frame at once instead of a full-screen splash. */
function BootScreen() {
  if (typeof window !== "undefined" && window.location.pathname.startsWith("/docs")) {
    return null;
  }
  return <AppShellSkeleton />;
}

const NoSSRWrapper = dynamic(
  () =>
    Promise.resolve((props: React.PropsWithChildren) => (
      <React.Fragment>{props.children}</React.Fragment>
    )),
  {
    ssr: false,
    loading: BootScreen,
  }
);

// NEXT_PUBLIC_* values are inlined at build time only when written out in full.
const firebaseConfig = pickFirebaseConfig(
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

function FirebaseNotConfigured() {
  return (
    <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", color: "#3F3F46", padding: 24 }}>
      <div style={{ maxWidth: 460 }}>
        <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>Firebase project is not set</h1>
        <p style={{ margin: 0, lineHeight: 1.6 }}>
          Add the NEXT_PUBLIC_FIREBASE_* variables (see .env.example) in your hosting
          settings and deploy again. The app does not start without them, so it can
          never open another website&apos;s data by mistake.
        </p>
      </div>
    </div>
  );
}

let firestoreInstance: Firestore | null = null;

/**
 * Firestore with an on-device cache: data opened before shows at once (and works
 * offline) while the server catches up, and resumed listeners read less.
 */
function getAppFirestore(app: Parameters<typeof getFirestore>[0]) {
  if (!firestoreInstance) {
    try {
      firestoreInstance = initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
    } catch {
      // Already initialised (hot reload) or no IndexedDB: use the plain instance.
      firestoreInstance = getFirestore(app);
    }
  }
  return firestoreInstance;
}

const FirebaseProviders: React.FC<PropsWithChildren> = ({ children }) => {
  const app = useFirebaseApp();
  const auth = getAuth(app);
  const firestore = getAppFirestore(app);
  return (
    <AuthProvider sdk={auth}>
      <FirestoreProvider sdk={firestore}>{children}</FirestoreProvider>
    </AuthProvider>
  );
};

const FirebaseWrapper: React.FC<PropsWithChildren> = ({ children }) => {
  if (!firebaseConfig) {
    return <FirebaseNotConfigured />;
  }
  return (
    <FirebaseAppProvider firebaseConfig={firebaseConfig} suspense={true}>
      <FirebaseProviders>
        <LayoutProvider>{children}</LayoutProvider>
      </FirebaseProviders>
    </FirebaseAppProvider>
  );
};

// export const metadata = {
//   title: "RNG Books",
//   description: "Accounting Books Keeping Software",
// };

const SignedInApp: React.FC<PropsWithChildren & { uid: string }> = ({
  uid,
  children,
}) => {
  const { getRef } = useUserResource();
  const user = useFirestoreDocData(getRef(uid), { suspense: true }).data as
    | User
    | undefined;

  if (!user?.id) {
    return <LoginPage />;
  }

  return (
    <UserProvider value={user}>
      <AppLockGate>{children}</AppLockGate>
    </UserProvider>
  );
};

const Authenticate: React.FC<PropsWithChildren> = ({ children }) => {
  // The docs are public: readable before signing in.
  if (usePathname()?.startsWith("/docs")) {
    return <>{children}</>;
  }
  return <AuthenticateInner>{children}</AuthenticateInner>;
};

const AuthenticateInner: React.FC<PropsWithChildren> = ({ children }) => {
  const { data } = useSigninCheck({ suspense: true });

  if (!data.signedIn || !data.user) {
    return <LoginPage />;
  }

  return <SignedInApp uid={data.user.uid}>{children}</SignedInApp>;
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <title>RNG Books</title>
        <meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />
        <meta name="application-name" content="RNG Books" />
        <meta property="og:site_name" content="RNG Books" />
        <meta property="og:title" content="RNG Books" />
        <meta property="og:description" content="Books that stay in balance." />
        <meta property="og:image" content="https://rng-books-v2.vercel.app/icon-512.png" />
        <meta name="twitter:card" content="summary" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="description" content="Indian account books: ledgers, statements and reports" />
        <meta name="apple-mobile-web-app-title" content="RNG Books" />
        <meta name="theme-color" content="#F6F6F7" />
        <script dangerouslySetInnerHTML={{ __html: INSTALL_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <NoSSRWrapper>
          <ThemeRegistry>
            <Suspense fallback={null}>
              <RouteProgress />
              <PwaRunner />
            </Suspense>
            <Suspense fallback={<BootScreen />}>
              <FirebaseWrapper>
                <Authenticate>
                  <Suspense fallback={<BootScreen />}>{children}</Suspense>
                </Authenticate>
              </FirebaseWrapper>
            </Suspense>
          </ThemeRegistry>
        </NoSSRWrapper>
      </body>
    </html>
  );
}
