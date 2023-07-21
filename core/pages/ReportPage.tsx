"use client";

import { Container, Stack } from "@mui/material";
import { ReportBalanceSheet } from "../bs";
import { CapitalGroupsReport, CapitalReport } from "../capital";

export default function ReportPage() {
  return (
    <Container maxWidth="md" sx={{ my: 2 }}>
      <Stack gap={2}>
        <CapitalGroupsReport />
        <CapitalReport />
        <ReportBalanceSheet />
      </Stack>
    </Container>
  );
}
