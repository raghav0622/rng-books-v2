"use client";

import { WatchBookOrGroup } from "@/core/common";
import { Grid, Typography } from "@mui/material";
import React from "react";
import { SoloReportingTable, ViewTransaction } from "./SoloReportingTable";

export const ReportingTransactionTable: React.FC<{
  id: string;
  watch: WatchBookOrGroup[];
  additionalTransactions?: ViewTransaction[];
  crForwardLabel: string;
  drForwardLabel: string;
  title: string;
}> = ({
  id,
  watch,
  additionalTransactions,
  crForwardLabel,
  drForwardLabel,
  title,
}) => {
  const additionalCRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance > 0)
    : [];
  const additionalDRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance < 0)
    : [];

  const creditBooks = watch.filter((w) => w.balance > 0);

  const debitBooks = watch.filter((w) => w.balance < 0);

  const drtTransCount = debitBooks.length + additionalDRTransactions.length;
  const crTransCount = creditBooks.length + additionalCRTransactions.length;

  const minTransactionCount =
    drtTransCount > crTransCount ? drtTransCount : crTransCount;

  const crTotal =
    creditBooks.reduce((prev, elem) => (elem.balance || 0) + prev, 0) +
    additionalCRTransactions.reduce(
      (prev, elem) => (elem.balance || 0) + prev,
      0
    );

  const drTotal =
    debitBooks.reduce((prev, elem) => (elem.balance || 0) + prev, 0) +
    additionalDRTransactions.reduce(
      (prev, elem) => (elem.balance || 0) + prev,
      0
    );

  const total = crTotal + drTotal;

  const drLastTransaction: ViewTransaction | undefined =
    total > 0
      ? {
          name: crForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const crLastTransaction: ViewTransaction | undefined =
    total < 0
      ? {
          name: drForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;
  return (
    <Grid container spacing={2}>
      <Grid item xs={12}>
        <Typography variant="h6" fontWeight={700} textAlign={"center"}>
          {title}
        </Typography>
      </Grid>
      <Grid item xs={12} lg={6}>
        <SoloReportingTable
          id={id + "dr-table"}
          minTransactionCount={minTransactionCount}
          watch={debitBooks}
          additionalTransactions={additionalDRTransactions}
          lastTransaction={drLastTransaction}
        />
      </Grid>
      <Grid item xs={12} lg={6}>
        <SoloReportingTable
          id={id + "cr-table"}
          minTransactionCount={minTransactionCount}
          watch={creditBooks}
          additionalTransactions={additionalCRTransactions}
          lastTransaction={crLastTransaction}
        />
      </Grid>
    </Grid>
  );
};

export const ViewCapitalAccountTable = () => {};
