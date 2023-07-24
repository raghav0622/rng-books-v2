"use client";

import { Container, Stack } from "@mui/material";
import {
  CapitalGroupsReport,
  CapitalReport,
  ReportBalanceSheet,
} from "../components";

export default function ReportPage() {
  return (
    <Container maxWidth="lg" sx={{ my: 2 }}>
      <Stack gap={8}>
        <CapitalGroupsReport />
        <CapitalReport />
        <ReportBalanceSheet />
      </Stack>
    </Container>
  );
}
