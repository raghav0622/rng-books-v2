"use client";

import { Container, Stack } from "@mui/material";
import {
  CapitalGroupsReport,
  CapitalReport,
  ReportBalanceSheet,
} from "../report";

export default function ReportPage() {
  return (
    <Container maxWidth="md" sx={{ my: 2 }}>
      <Stack gap={8}>
        <CapitalGroupsReport />
        <CapitalReport />
        <ReportBalanceSheet />
      </Stack>
    </Container>
  );
}
