"use client";

import { Container, Stack } from "@mui/material";
import {
  CapitalGroupsReport,
  CapitalReport,
  CapitalSummary,
  ReportBalanceSheet,
} from "../components";

export default function ReportPage() {
  return (
    <Container maxWidth="lg" sx={{ my: 2 }}>
      <Stack gap={8}>
        <CapitalSummary />
        <CapitalGroupsReport />
        <CapitalReport />
        <ReportBalanceSheet />
      </Stack>
    </Container>
  );
}
