"use client";

import { useAuthorization } from "@/core/api";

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
