"use client";

import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

import dynamic from "next/dynamic";
import React, { PropsWithChildren } from "react";
import { RecoilRoot } from "recoil";

import {
  AuthProvider,
  FirebaseAppProvider,
  FirestoreProvider,
  useFirebaseApp,
} from "reactfire";

import { ThemeRegistry } from "@/Theme";
import { UserProvider, useGetCurrentUser } from "@/core/api";
import { LayoutProvider } from "@/layout";
import LoginPage from "@/page/LoginPage";

const NoSSRWrapper = dynamic(
  () =>
    Promise.resolve((props: React.PropsWithChildren) => (
      <React.Fragment>{props.children}</React.Fragment>
    )),
  {
    ssr: false,
  }
);

const firebaseConfigTest = {
  apiKey: "AIzaSyA3ZdxorCtBNLaDQYzjJmICjqEnSyVOUz8",
  authDomain: "rng-books-test.firebaseapp.com",
  projectId: "rng-books-test",
  storageBucket: "rng-books-test.appspot.com",
  messagingSenderId: "981024339411",
  appId: "1:981024339411:web:8f29cc5dc237c33d396b26",
  measurementId: "G-RX2JNG0CP4",
};

const FirebaseProviders: React.FC<PropsWithChildren> = ({ children }) => {
  const app = useFirebaseApp();
  const auth = getAuth(app);
  const firestore = getFirestore(app);
  return (
    <AuthProvider sdk={auth}>
      <FirestoreProvider sdk={firestore}>{children}</FirestoreProvider>
    </AuthProvider>
  );
};

export const FirebaseWrapper: React.FC<PropsWithChildren> = ({ children }) => {
  return (
    <FirebaseAppProvider firebaseConfig={firebaseConfigTest} suspense={true}>
      <FirebaseProviders>
        <LayoutProvider>{children}</LayoutProvider>
      </FirebaseProviders>
    </FirebaseAppProvider>
  );
};

export const metadata = {
  title: "RNG Books",
  description: "Accounting Books Keeping Software",
};

const Authenticate: React.FC<PropsWithChildren> = ({ children }) => {
  const user = useGetCurrentUser();

  if (!!!user) {
    return <LoginPage />;
  } else {
    return <UserProvider value={user}>{children}</UserProvider>;
  }
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <NoSSRWrapper>
          <RecoilRoot>
            <ThemeRegistry>
              <FirebaseWrapper>
                <Authenticate>{children}</Authenticate>
              </FirebaseWrapper>
            </ThemeRegistry>
          </RecoilRoot>
        </NoSSRWrapper>
      </body>
    </html>
  );
}
