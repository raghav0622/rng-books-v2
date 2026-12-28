"use client";

import "@/core/start";
import { PropsWithChildren, ReactNode, Suspense, useEffect } from "react";
import { BOOT_CSS, BOOT_HTML, BOOT_SCRIPT } from "./bootFrame";

import {
  LayoutProvider,
  ThemeRegistry,
  UserProvider,
} from "@/core";
import { LoginPage } from "@/core/auth/loginFile";
import { useSignIn } from "@/core/auth/signIn";
import { firebase, hasFirebase } from "@/core/firebase";
import { INSTALL_SCRIPT } from "@/core/layout/InstallApp";
import { AppLockGate } from "@/core/lock/AppLockGate";
import { PwaRunner } from "@/core/pwa/PwaRunner";
import { usePathname } from "@/core/navigation/address";
import { RouteProgress } from "@/core/navigation/RouteProgress";
import { InBrowser, Waiting } from "@/core/navigation/starting";
import { sendLeft } from "@/core/year/sessions";

function FirebaseNotConfigured() {
  return (
    <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", color: "#43382C", padding: 24 }}>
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

/** The app of whoever is signed in; the login page for nobody. The docs are public. */
function SignedInOnly({ children }: PropsWithChildren) {
  const { person, confirmed } = useSignIn();
  const isDocs = usePathname() === "/docs";
  const uid = person?.id;

  // What an earlier visit could not send, also of years that are not opened now.
  useEffect(() => {
    if (uid && confirmed) void sendLeft(uid, firebase().db);
  }, [uid, confirmed]);

  if (isDocs) return <>{children}</>;
  if (!person) return confirmed ? <Suspense fallback={null}><LoginPage /></Suspense> : null;
  return (
    <UserProvider value={person}>
      <AppLockGate>{children}</AppLockGate>
    </UserProvider>
  );
}

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    // The service worker keeps only its own build's page, and knows it by this name.
    <html lang="en-IN" data-build={process.env.NEXT_PUBLIC_BUILD} suppressHydrationWarning>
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
        <link rel="preconnect" href="https://firestore.googleapis.com" />
        <link rel="preconnect" href="https://identitytoolkit.googleapis.com" crossOrigin="" />
        <link rel="preconnect" href="https://securetoken.googleapis.com" crossOrigin="" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="description" content="Indian account books: ledgers, statements and reports" />
        <meta name="apple-mobile-web-app-title" content="RNG Books" />
        <meta name="theme-color" content="#F6F5F2" />
        <style dangerouslySetInnerHTML={{ __html: BOOT_CSS }} />
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT + INSTALL_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <div id="boot" aria-hidden dangerouslySetInnerHTML={{ __html: BOOT_HTML }} />
        <InBrowser>
          <ThemeRegistry>
            <Suspense fallback={null}>
              <RouteProgress />
              <PwaRunner />
            </Suspense>
            {hasFirebase ? (
              <LayoutProvider>
                <SignedInOnly>
                  <Suspense fallback={<Waiting />}>{children}</Suspense>
                </SignedInOnly>
              </LayoutProvider>
            ) : (
              <FirebaseNotConfigured />
            )}
          </ThemeRegistry>
        </InBrowser>
      </body>
    </html>
  );
}
