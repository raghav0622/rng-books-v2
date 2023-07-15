"use client";

import { useAuthorization, useGetCurrentUser } from "@/core";
import React from "react";
import { RecoilRoot } from "recoil";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = useGetCurrentUser();
  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
  });
  if (!user) return null;

  return <RecoilRoot>{children}</RecoilRoot>;
}
