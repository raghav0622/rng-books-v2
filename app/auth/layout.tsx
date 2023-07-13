"use client";

import { useAuthorization } from "@/aapi/auth/useAuthorization";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  useAuthorization({
    redirectAuthenticatedTo: "/",
  });

  return <>{children}</>;
}
