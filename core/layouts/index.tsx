"use client";

import { CompanySidebar } from "@/core/api";
import { usePopulateAndDepopulateState } from "@/core/api/state";
import DasboardContent from "@/layout/DashboardContent";
import DashboardLayout from "@/layout/DashboardLayout";
import React, { useEffect } from "react";

export default function CompanyLayout({
  children,
  id,
}: {
  children: React.ReactNode;
  id: string;
}) {
  const { render, populate, dePopulate } = usePopulateAndDepopulateState();

  useEffect(() => {
    (async function () {
      await populate(id);
    })();
    return () => {
      dePopulate();
    };
  }, []);

  if (!render) {
    return null;
  }

  return (
    <DashboardLayout>
      <DasboardContent sidebar={<CompanySidebar />}>{children}</DasboardContent>
    </DashboardLayout>
  );
}
