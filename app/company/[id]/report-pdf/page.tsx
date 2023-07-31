"use client";

import { useCompanyState, useFYState } from "@/core/api";
import React from "react";

const ReportPage = React.lazy(() => import("@/core/pages/PDFReport"));

export default function PDFReportPage() {
  const fy = useFYState();
  const { company } = useCompanyState();
  return (
    <>
      <ReportPage fy={fy} company={company} />
    </>
  );
}
