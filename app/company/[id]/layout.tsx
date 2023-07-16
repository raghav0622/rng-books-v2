"use client";

import { CompanySidebar } from "@/components/company/CompanySidebar";
import { usePopulateAndDepopulateState } from "@/state";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import React, { useEffect } from "react";
import CompanyLoader from "../loading";
const DasboardContent = dynamic(() => import("@/layout/DashboardContent"), {
  ssr: false,
});
const DashboardLayout = dynamic(() => import("@/layout/DashboardLayout"), {
  ssr: false,
});

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const id = usePathname().split("/")[2];

  const { render, populate, dePopulate } = usePopulateAndDepopulateState();

  useEffect(() => {
    (async function () {
      await populate(id);
    })();
    return () => {
      dePopulate();
    };
  }, []);

  return render ? (
    <DashboardLayout>
      <DasboardContent sidebar={<CompanySidebar />}>{children}</DasboardContent>
    </DashboardLayout>
  ) : (
    <CompanyLoader />
  );
}
