"use client";

import dynamic from "next/dynamic";

const DashboardPage = dynamic(() => import("@/core/pages/Dashboard"), {
  ssr: false,
});

export default function FYDashboardPage() {
  return <DashboardPage />;
}
