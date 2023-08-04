"use client";

import { useAuthorization } from "@/core/api";
import { lazy } from "react";

const UserDashboardPage = lazy(() => import("@/core/pages/UserDashboardPage"));

export default function RootPage() {
  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
  });

  return <UserDashboardPage />;
}
