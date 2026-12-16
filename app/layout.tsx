"use client";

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
import { useUserResource } from "@/core/resources";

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

const firebaseConfig = {
  apiKey: "AIzaSyA3ZdxorCtBNLaDQYzjJmICjqEnSyVOUz8",
  authDomain: "rng-books-test.firebaseapp.com",
  projectId: "rng-books-test",
  storageBucket: "rng-books-test.firebasestorage.app",
  messagingSenderId: "981024339411",
  appId: "1:981024339411:web:8f29cc5dc237c33d396b26",
  measurementId: "G-RX2JNG0CP4",
};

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

  return <UserProvider value={user}>{children}</UserProvider>;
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
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <NoSSRWrapper>
          <ThemeRegistry>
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
