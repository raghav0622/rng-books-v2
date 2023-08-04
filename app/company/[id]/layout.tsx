"use client";

import { useAuthorization, useCurrentUser } from "@/core/api";
import CompanyLayout from "@/core/layouts";
import { usePathname } from "next/navigation";
import React from "react";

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
