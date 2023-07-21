"use client";

import DasboardContent from "@/layout/DashboardContent";
import DashboardLayout from "@/layout/DashboardLayout";
import React, { useEffect } from "react";
import { usePopulateAndDepopulateState } from "../api";
import { CompanySidebar } from "./_CompanySidebar";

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
