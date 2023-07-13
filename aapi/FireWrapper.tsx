"use client";

import { PropsWithChildren } from "react";
import {
  FirebaseAppProvider,
  FirestoreProvider,
  useFirebaseApp,
} from "reactfire";
// https://firebase.google.com/docs/web/setup#available-libraries
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { AuthProvider } from "reactfire";
import { useGetCurrentUser } from "./auth/useGetCurrentUser";
import { UserProvider } from "./user/_context";
const firebaseConfig = {
  apiKey: "AIzaSyBHpBTWPodwB-chty3RKVTy7R4Cbi2RtIU",
  authDomain: "rng-books.firebaseapp.com",
  projectId: "rng-books",
  storageBucket: "rng-books.appspot.com",
  messagingSenderId: "458799424638",
  appId: "1:458799424638:web:c7fb1a2babcccee84be42f",
  measurementId: "G-92WEP6NRKE",
};

const firebaseConfigTest = {
  apiKey: "AIzaSyA3ZdxorCtBNLaDQYzjJmICjqEnSyVOUz8",
  authDomain: "rng-books-test.firebaseapp.com",
  projectId: "rng-books-test",
  storageBucket: "rng-books-test.appspot.com",
  messagingSenderId: "981024339411",
  appId: "1:981024339411:web:8f29cc5dc237c33d396b26",
  measurementId: "G-RX2JNG0CP4",
};

const UserWrapper: React.FC<PropsWithChildren> = ({ children }) => {
  const user = useGetCurrentUser();
  return <UserProvider value={user || undefined}>{children}</UserProvider>;
};

const FirebaseProviders: React.FC<PropsWithChildren> = ({ children }) => {
  const app = useFirebaseApp();
  const auth = getAuth(app);
  const firestore = getFirestore(app);
  return (
    <AuthProvider sdk={auth}>
      <FirestoreProvider sdk={firestore}>
        <UserWrapper>{children}</UserWrapper>
      </FirestoreProvider>
    </AuthProvider>
  );
};

export const FirebaseWrapper: React.FC<PropsWithChildren> = ({ children }) => {
  return (
    <FirebaseAppProvider firebaseConfig={firebaseConfigTest} suspense={true}>
      <FirebaseProviders>{children}</FirebaseProviders>
    </FirebaseAppProvider>
  );
};

export default FirebaseWrapper;
