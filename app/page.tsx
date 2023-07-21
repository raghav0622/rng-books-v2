"use client";

import { useAuthorization } from "@/core/api";

export default function RootPage() {
  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
    redirectAuthenticatedTo: "/admin",
  });

  return null;
}
