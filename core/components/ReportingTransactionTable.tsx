"use client";

import { Grid, Stack, Typography } from "@mui/material";
import React, { useMemo } from "react";
import { WatchBookOrGroup, useGroupAPI, watchToBooks } from "../api";
import { SoloReportingTable, ViewTransaction } from "./SoloReportingTable";

export const ReportingTransactionTable: React.FC<{
  id: string;
  watch: WatchBookOrGroup[];
  action?: React.ReactNode;
  additionalTransactions?: ViewTransaction[];
  crForwardLabel: string;
  drForwardLabel: string;
  title: string;
  watchUpdater?: (watch: WatchBookOrGroup) => WatchBookOrGroup;
}> = ({
  id,
  watch: payload,
  additionalTransactions,
  crForwardLabel,
  drForwardLabel,
  title,
  action = null,
  watchUpdater,
}) => {
  const { getGroupData } = useGroupAPI();

  const watch = useMemo(() => {
    const watchPayload: WatchBookOrGroup[] = watchToBooks(
      payload,
      getGroupData
    );

    if (watchUpdater) {
      return watchPayload.map((w) => watchUpdater(w));
    } else {
      return watchPayload;
    }
  }, [payload, watchUpdater]);

  const additionalCRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance > 0)
    : [];
  const additionalDRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance < 0)
    : [];

  const creditWatch = watch.filter((w) => w.balance > 0);

  const debitWatch = watch.filter((w) => w.balance < 0);

  const drtTransCount = debitWatch.length + additionalDRTransactions.length;
  const crTransCount = creditWatch.length + additionalCRTransactions.length;

  const minTransactionCount =
    drtTransCount > crTransCount ? drtTransCount : crTransCount;

  const crTotal =
    creditWatch.reduce((prev, elem) => (elem.balance || 0) + prev, 0) +
    additionalCRTransactions.reduce(
      (prev, elem) => (elem.balance || 0) + prev,
      0
    );

  const drTotal =
    debitWatch.reduce((prev, elem) => (elem.balance || 0) + prev, 0) +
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
        <Stack
          direction="row"
          gap={2}
          alignItems="center"
          justifyContent="center"
          width="100%"
        >
          <Typography variant="h6" fontWeight={700} textAlign={"center"}>
            {title}
          </Typography>
          {action}
        </Stack>
      </Grid>
      <Grid item xs={12} lg={6}>
        <SoloReportingTable
          id={id + "dr-table"}
          minTransactionCount={minTransactionCount}
          watch={debitWatch}
          additionalTransactions={additionalDRTransactions}
          lastTransaction={drLastTransaction}
        />
      </Grid>
      <Grid item xs={12} lg={6}>
        <SoloReportingTable
          id={id + "cr-table"}
          minTransactionCount={minTransactionCount}
          watch={creditWatch}
          additionalTransactions={additionalCRTransactions}
          lastTransaction={crLastTransaction}
        />
      </Grid>
    </Grid>
  );
};

export const ViewCapitalAccountTable = () => {};
