"use client";

import dynamic from "next/dynamic";

const AdminDashboardPage = dynamic(() => import("./AdminPage"), { ssr: false });

export default function DashboardPage() {
  return <AdminDashboardPage />;
}
