"use client";

import { WatchBookOrGroup } from "@/core/common";
import { Grid } from "@mui/material";
import React from "react";
import { SoloReportingTable } from "./SoloReportingTable";

export const ReportingTransactionTable: React.FC<{
  debitTransactions: WatchBookOrGroup[];
  creditTransactions: WatchBookOrGroup[];
}> = ({ debitTransactions, creditTransactions }) => {
  const drtTransCount = debitTransactions.length;
  const crTransCount = creditTransactions.length;

  // const minTransactionCount = drCount > crCount ? drCount : crCount;

  const crTotal = creditTransactions.reduce(
    (prev, elem) => elem.balance + prev,
    0
  );

  const drTotal = debitTransactions.reduce(
    (prev, elem) => elem.balance + prev,
    0
  );

  return (
    <Grid container spacing={2}>
      <Grid item xs={12} lg={6}>
        <SoloReportingTable transactions={debitTransactions} />
      </Grid>
      <Grid item xs={12} lg={6}>
        <SoloReportingTable transactions={debitTransactions} />
      </Grid>
    </Grid>
  );
};

export const ViewCapitalAccountTable = () => {};
