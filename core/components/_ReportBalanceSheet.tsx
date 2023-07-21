"use client";

import { useFYState } from "@/core/api/state";
import React from "react";
import { createWatch } from "../api";
import { ReportingTransactionTable } from "./ReportingTransactionTable";

export const ReportBalanceSheet: React.FC = () => {
  const { capital, groups, books, name } = useFYState();
  const bsGroups = groups
    .filter((g) => !g.capital)
    .map((g) => createWatch({ ...g, balance: -g.balance }));
  const bsbooks = books
    .filter((g) => !g.capital && !g.group)
    .map((g) => {
      if (g.type === "Ledger") {
        return createWatch({ ...g, balance: -g.balance });
      } else {
        return createWatch(g);
      }
    });

  const watch = [...bsGroups, ...bsbooks];

  return (
    <ReportingTransactionTable
      id="report-balance-sheet"
      title={`Balance Sheet for ${name}`}
      watch={watch}
      crForwardLabel="Surplus"
      drForwardLabel="Short"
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
