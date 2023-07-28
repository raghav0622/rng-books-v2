"use client";

import { useFYState } from "@/core/api";
import React from "react";

const ReportPage = React.lazy(() => import("@/core/pages/PDFReport"));

export default function PDFReportPage() {
  const fy = useFYState();

  return (
    <>
      <ReportPage fy={fy} />
    </>
  );
}
