"use client";

import { useAuthorization } from "@/aapi/auth/useAuthorization";
import { useCurrentUser } from "@/aapi/user/_context";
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
