"use client";

import { useAuthorization } from "@/core/api";
import RootLoader from "./loading";

export default function RootPage() {
  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
    redirectAuthenticatedTo: "/admin",
  });

  return <RootLoader />;
}
