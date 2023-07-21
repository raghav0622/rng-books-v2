"use client";

import { WatchBookOrGroup } from "@/core/api/common";
import { useGroupAPI } from "@/core/api/group";
import { Grid, Typography } from "@mui/material";
import React, { useMemo } from "react";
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
  watch: payload,
  additionalTransactions,
  crForwardLabel,
  drForwardLabel,
  title,
}) => {
  const { getGroupData } = useGroupAPI();

  const watch = useMemo(() => {
    const watchPayload: WatchBookOrGroup[] = [];
    payload.forEach((w) => {
      if (w.recordType === "group" && !w.pirmary) {
        const groupWatch = getGroupData(w.id).watch;
        groupWatch.forEach((b) => {
          watchPayload.push(b);
        });
      } else {
        watchPayload.push(w);
      }
    });
    return watchPayload;
  }, [payload]);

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
        <Typography variant="h6" fontWeight={700} textAlign={"center"}>
          {title}
        </Typography>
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
