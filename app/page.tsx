"use client";

import { useAuthorization } from "@/aapi/auth/useAuthorization";

export default function RootPage() {
  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
    redirectAuthenticatedTo: "/admin",
  });

  return null;
}
