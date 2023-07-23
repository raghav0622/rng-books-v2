"use client";

import { useFYState } from "@/core/api/state";
import React from "react";
import { ReportingTransactionTable } from "./ReportingTransactionTable";

export const ReportBalanceSheet: React.FC = () => {
  const { capital, groups, books, name } = useFYState();
  const bsGroups = groups.filter((g) => !g.capital && !g.group);

  const bsbooks = books.filter((g) => !g.capital && !g.group);

  const watch = [...bsGroups, ...bsbooks];

  return (
    <ReportingTransactionTable
      id="report-balance-sheet"
      title={`Balance Sheet for ${name}`}
      watch={watch}
      crForwardLabel="Short"
      drForwardLabel="Surplus"
      watchUpdater={(w) => ({
        ...w,
        balance: w.type === "Ledger" ? -w.balance : w.balance,
      })}
      additionalTransactions={[
        {
          name: "Capital Account",
          balance: -capital.carryForward,
          bold: true,
        },
      ]}
    />
  );
};
