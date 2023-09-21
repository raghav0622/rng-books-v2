"use client";

import { Container } from "@mui/material";
import dynamic from "next/dynamic";

const BalanceSheetPDFViewer = dynamic(
  () => import("@/core/report-pdf/BalanceSheetPDF"),
  { ssr: false }
);
export default function DashboardPage() {
  return (
    <Container maxWidth="md" sx={{ my: 2 }}>
      <BalanceSheetPDFViewer />
    </Container>
  );
}
