"use client";

import { useAuthorization, useCurrentUser } from "@/core/api";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import React from "react";
const CompanyLayout = dynamic(() => import("@/core/layouts"), { ssr: false });

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const id = usePathname().split("/")[2];

  const user = useCurrentUser();
  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
  });
  if (!user) return null;

  return <CompanyLayout id={id}>{children}</CompanyLayout>;
}
