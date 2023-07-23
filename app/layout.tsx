"use client";
import ThemeRegistry from "@/Theme/ThemeRegistry";
import { LayoutProvider } from "@/layout/LayoutContext";
import dynamic from "next/dynamic";
import React from "react";
const FirebaseWrapper = dynamic(() => import("@/components/FireWrapper"), {
  ssr: false,
});

export const metadata = {
  title: "RNG Books",
  description: "Accounting Books Keeping Software",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <ThemeRegistry>
          <FirebaseWrapper>
            <LayoutProvider>{children}</LayoutProvider>
          </FirebaseWrapper>
        </ThemeRegistry>
      </body>
    </html>
  );
}
