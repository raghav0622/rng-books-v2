"use client";

import {
  useAuthorization,
  useCompanyDataOnce,
  useCurrentUser,
  useFYDataOnce,
} from "@/core/api";
import { useCompanyState, useFYState } from "@/core/state";
import DasboardContent from "@/layout/DashboardContent";
import DashboardLayout from "@/layout/DashboardLayout";
import { usePathname } from "next/navigation";
import React, { useEffect } from "react";
import { RecoilRoot } from "recoil";
import { CompanySidebar } from "./sidebar";

function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const id = usePathname().split("/")[2];

  const fy = useFYDataOnce(id);
  const company = useCompanyDataOnce(fy.companyId);

  const [fyState, setFY] = useFYState();
  const [companyState, setCompany] = useCompanyState();

  useEffect(() => {
    setFY(fy);
  }, [fy]);
  useEffect(() => {
    setCompany(company);
  }, [company]);

  // useEffect(() => {
  //   console.log(fyState);
  // }, [fyState]);

  if (fyState !== undefined && companyState !== undefined) {
    return <>{children}</>;
  }

  return null;
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = useCurrentUser();
  // const id = usePathname().split("/")[2];

  useAuthorization({
    redirectUnAuthenticatedTo: "/auth/signin",
  });

  if (!user) {
    return null;
  }

  return (
    <RecoilRoot>
      <LayoutWrapper>
        <DashboardLayout>
          <DasboardContent sidebar={<CompanySidebar />}>
            {children}
          </DasboardContent>
        </DashboardLayout>
      </LayoutWrapper>
    </RecoilRoot>
  );
}
