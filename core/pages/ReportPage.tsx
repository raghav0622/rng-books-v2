"use client";

import { Grid } from "@mui/material";
import {
  CapitalGroupsReport,
  CapitalReport,
  ReportBalanceSheet,
} from "../components";

export default function ReportPage() {
  return (
    <Grid maxWidth="md" container mx="auto" my={4} spacing={2}>
      <CapitalGroupsReport />
      <CapitalReport></CapitalReport>
      <ReportBalanceSheet />
    </Grid>
  );
}
