"use client";

import React from "react";
import { FY, Group, WatchBookOrGroup, createWatch } from "../api";
import { PDFReportingTransactionTable } from "./_TransTable";

import { logicalRender } from "@/schema-utils";
import { View } from "@react-pdf/renderer";
import { sortBy } from "lodash";
import { PDFBookTable } from "./BookTable";

const GroupReport: React.FC<{ group: Group; fy: FY }> = ({ fy, group }) => {
  return (
    <PDFReportingTransactionTable
      fy={fy}
      id={"report-bs-groups" + group.id}
      title={group.name}
      watch={group.watch}
      crForwardLabel="Net Cr"
      drForwardLabel="Net Dr"
      watchUpdater={(w) => ({
        ...w,
        balance: w.type === "Ledger" ? -w.balance : w.balance,
      })}
      crDescription="Assets"
      drDescription="Liabilites"
    />
  );
};

export const BalanceSheetPDF: React.FC<{ fy: FY }> = ({ fy }) => {
  const { capital, groups, books } = fy;

  const bsGroups = groups
    .filter((g) => !g.capital && !g.group)
    .map((w) => createWatch(w)) as WatchBookOrGroup[];
  const bsbooks = books
    .filter((g) => !g.capital && !g.group)
    .map((w) => createWatch(w)) as WatchBookOrGroup[];

  const watch = [...bsGroups, ...bsbooks];
  const bsgroups = groups.filter(
    (g) => !!!g.group && !!!g.capital && g.primary
  );

  const capitalGroups = groups.filter((g) => g.capital && g.primary);

  return (
    <>
      {logicalRender(
        !!capitalGroups.length,
        <>
          {capitalGroups.map((g) => (
            <PDFReportingTransactionTable
              fy={fy}
              id={"report-capital-group" + g.id}
              title={`${g.name}`}
              watch={g.watch}
              crForwardLabel="Net Cr"
              drForwardLabel="Net Dr"
              key={"capital-group" + g.id}
            />
          ))}
        </>
      )}
      <PDFReportingTransactionTable
        id="report-capital"
        fy={fy}
        title={`Capital Account`}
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
      <PDFReportingTransactionTable
        fy={fy}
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
      {logicalRender(
        !!bsgroups.length,
        <>
          {bsgroups.map((g) => (
            <GroupReport
              group={g}
              fy={fy}
              key={"balancesheetgroups--group" + g.id}
            />
          ))}
        </>
      )}
      {sortBy(books, "type", "subCategory", "transactionCount").map((b, i) => (
        <View
          style={{
            flex: "1 0 100%",
            display: "flex",
            flexDirection: "column",
            border: "1px solid #000",
            gap: "2px",
            padding: "4px",
          }}
          key={b.id + "data-print"}
          break={i == 0}
          wrap={i !== 0 && b.transactionCount > 35}
        >
          <PDFBookTable
            book={b}
            title={b.name}
            description={b.subCategory}
            fy={fy}
            id={b.id + "data-print"}
          />
        </View>
      ))}
    </>
  );
};
