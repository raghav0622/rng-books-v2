"use client";

import { CompanySidebar } from "@/components/company/CompanySidebar";
import DasboardContent from "@/layout/DashboardContent";
import DashboardLayout from "@/layout/DashboardLayout";
import { usePopulateState } from "@/state";
import { usePathname } from "next/navigation";
import React from "react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const id = usePathname().split("/")[2];

  const render = usePopulateState(id);

  return render ? (
    <DashboardLayout>
      <DasboardContent sidebar={<CompanySidebar />}>{children}</DasboardContent>
    </DashboardLayout>
  ) : null;
}
