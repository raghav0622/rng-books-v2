"use client";

import React from "react";

const FYDashboardPageC = React.lazy(
  () => import("@/core/fy/pages/FYDashboardPage")
);

export default function FYDashboardPage() {
  return <FYDashboardPageC />;
}
