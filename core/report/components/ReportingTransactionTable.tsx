"use client";

import { WatchBookOrGroup } from "@/core/common";
import { Grid, Typography } from "@mui/material";
import React from "react";
import {
  CreateViewTransactions,
  SoloReportingTable,
  ViewTransaction,
} from "./SoloReportingTable";

export const ReportingTransactionTable: React.FC<{
  watch: WatchBookOrGroup[];
  additionalTransactions?: ViewTransaction[];
  crForwardLabel: string;
  drForwardLabel: string;
  title: string;
}> = ({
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

  const creditTransactions = [
    ...additionalCRTransactions,
    ...CreateViewTransactions(watch.filter((w) => w.balance > 0)),
  ];

  const debitTransactions = [
    ...additionalDRTransactions,
    ...CreateViewTransactions(watch.filter((w) => w.balance < 0)),
  ];

  const drtTransCount = debitTransactions.length;
  const crTransCount = creditTransactions.length;

  const minTransactionCount =
    drtTransCount > crTransCount ? drtTransCount : crTransCount;

  const drTranscCountExtra =
    drtTransCount < minTransactionCount
      ? minTransactionCount - drtTransCount
      : 0;

  const crTranscCountExtra =
    crTransCount < minTransactionCount ? minTransactionCount - crTransCount : 0;

  const crTotal = creditTransactions.reduce(
    (prev, elem) => (elem.balance || 0) + prev,
    0
  );

  const drTotal = debitTransactions.reduce(
    (prev, elem) => (elem.balance || 0) + prev,
    0
  );

  const difference = crTotal + drTotal;

  const drLastTransaction: ViewTransaction =
    difference === 0
      ? {
          name: crForwardLabel,
          balance: undefined,
        }
      : difference > 0
      ? {
          name: crForwardLabel,
          balance: -difference,
          bold: true,
        }
      : {
          name: crForwardLabel,
          balance: undefined,
        };

  const crLastTransaction: ViewTransaction =
    difference === 0
      ? {
          name: crForwardLabel,
          balance: undefined,
        }
      : difference < 0
      ? {
          name: drForwardLabel,
          balance: -difference,
          bold: true,
        }
      : {
          name: drForwardLabel,
          balance: undefined,
        };

  const crTransactions = [
    ...creditTransactions,
    ...Array.apply(0, Array(crTranscCountExtra)).map((v, i) => ({
      name: "extra-entry-cr" + i,
      balance: undefined,
    })),
    crLastTransaction,
  ] as ViewTransaction[];

  const drTransactions = [
    ...debitTransactions,
    ...Array.apply(0, Array(drTranscCountExtra)).map((v, i) => ({
      name: "extra-entry-dr" + i,
      balance: undefined,
    })),
    drLastTransaction,
  ] as ViewTransaction[];
  return (
    <Grid container spacing={2}>
      <Grid item xs={12}>
        <Typography variant="h6" textAlign={"center"}>
          {title}
        </Typography>
      </Grid>
      <Grid item xs={12} lg={6}>
        <SoloReportingTable transactions={drTransactions} />
      </Grid>
      <Grid item xs={12} lg={6}>
        <SoloReportingTable transactions={crTransactions} />
      </Grid>
    </Grid>
  );
};

export const ViewCapitalAccountTable = () => {};
