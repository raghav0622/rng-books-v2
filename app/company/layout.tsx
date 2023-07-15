"use client";

import { useAuthorization } from "@/core";
import React from "react";
import { RecoilRoot } from "recoil";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
  });

  return <RecoilRoot>{children}</RecoilRoot>;
}
