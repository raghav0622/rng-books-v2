"use client";

import React from "react";

const FYDashboardPageC = React.lazy(
  () => import("@/core/pages/FYDashboardPage")
);

export default function FYDashboardPage() {
  return <FYDashboardPageC />;
}
