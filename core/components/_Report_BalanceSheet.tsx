"use client";

import { useFYState } from "@/core/api/state";
import React, { useMemo } from "react";
import { WatchBookOrGroup, createWatch } from "../api";
import { ReportingTransactionTable } from "./ReportingTransactionTable";
import { BalanceSheetGroups } from "./_Report_BalanceSheetGroups";

export const ReportBalanceSheet: React.FC = () => {
  const { capital, groups, books } = useFYState();

  const watch = useMemo(() => {
    const bsGroups = groups
      .filter((g) => !g.capital && !g.group)
      .map((w) => createWatch(w)) as WatchBookOrGroup[];
    const bsbooks = books
      .filter((g) => !g.capital && !g.group)
      .map((w) => createWatch(w)) as WatchBookOrGroup[];

    const result = [...bsGroups, ...bsbooks];
    return result;
  }, [groups, books]);

  return (
    <>
      <ReportingTransactionTable
        id="report-balance-sheet"
        title={`Balance Sheet`}
        watch={watch}
        crForwardLabel="Short"
        drForwardLabel="Surplus"
        watchUpdater={(w) => ({
          ...w,
          balance: w.type === "Ledger" ? -w.balance : w.balance,
        })}
        crDescription="Assets"
        drDescription="Liabilites"
        additionalTransactions={[
          {
            name: "Capital Account",
            balance: -capital.carryForward,
            bold: true,
          },
        ]}
      />
      <BalanceSheetGroups />
    </>
  );
};
