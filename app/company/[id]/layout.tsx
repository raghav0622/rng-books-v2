"use client";

import { useAuthorization, useCurrentUser } from "@/core";
import React from "react";

import { usePathname } from "next/navigation";
import { RecoilRoot } from "recoil";

const CompanyLayout = React.lazy(() => import("@/core/company/layouts"));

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

  return (
    <RecoilRoot>
      <CompanyLayout id={id}>{children}</CompanyLayout>
    </RecoilRoot>
  );
}
