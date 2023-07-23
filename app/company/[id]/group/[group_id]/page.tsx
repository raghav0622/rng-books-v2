"use client";
import { useParams } from "next/navigation";
import React from "react";

const DashboardGroup = React.lazy(() => import("@/core/pages/DashboardGroup"));

export default function GroupPage() {
  const { group_id } = useParams();
  return <DashboardGroup id={group_id} />;
}
