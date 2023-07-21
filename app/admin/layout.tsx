"use client";

import { useAuthorization, useCurrentUser } from "@/core/api";
import DashboardLayout from "@/layout/DashboardLayout";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = useCurrentUser();

  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
  });

  if (!user) {
    return null;
  }
  return <DashboardLayout viewSidebar={false}>{children}</DashboardLayout>;
}
