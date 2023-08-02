"use client";

import React from "react";

const ReportPage = React.lazy(() => import("@/core/pages/PDFReport"));

export default function PDFReportPage() {
  return <ReportPage />;
}
