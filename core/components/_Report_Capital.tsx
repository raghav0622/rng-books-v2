"use client";

import { Stack } from "@mui/material";
import { useFYState } from "../api";
import { ReportingTransactionTable } from "./ReportingTransactionTable";

export function CapitalReport() {
  const { capital, name } = useFYState();

  return (
    <Stack gap={2}>
      <ReportingTransactionTable
        id="report-capital"
        title={`Capital Account for ${name}`}
        watch={capital.watch}
        crForwardLabel="To Balance C/F"
        drForwardLabel="Capital Short"
        additionalTransactions={[
          {
            name: "By Balance B/F",
            balance: capital.backForward,
            bold: true,
          },
        ]}
      />
    </Stack>
  );
}
