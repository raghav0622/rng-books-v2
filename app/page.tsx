"use client";

import { useAuthorization } from "@/core";

export default function RootPage() {
  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
    redirectAuthenticatedTo: "/admin",
  });

  return null;
}
