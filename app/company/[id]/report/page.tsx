"use client";

import React from "react";

const ReportPage = React.lazy(() => import("@/core/pages/ReportPage"));

export default function ReportPageC() {
  return <ReportPage />;
}
