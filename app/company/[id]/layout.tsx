"use client";

import { useAuthorization, useCurrentUser } from "@/core/api";
import DasboardContent from "@/layout/DashboardContent";
import DashboardLayout from "@/layout/DashboardLayout";
import { useParams } from "next/navigation";
import React from "react";
const LayoutProvider = React.lazy(() => import("./LayoutProvider"));

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = useCurrentUser();
  const { id } = useParams();
  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
  });

  if (!user) {
    return null;
  }

  return (
    <LayoutProvider id={id}>
      <DashboardLayout>
        <DasboardContent>{children}</DasboardContent>
      </DashboardLayout>
    </LayoutProvider>
  );
}
