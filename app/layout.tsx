"use client";
import ThemeRegistry from "@/Theme/ThemeRegistry";
import FirebaseWrapper from "@/components/FireWrapper";
import { LayoutProvider } from "@/layout/LayoutContext";
import React from "react";

export const metadata = {
  title: "RNG Fire-MUI",
  description: "RNG Fire-MUI",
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
