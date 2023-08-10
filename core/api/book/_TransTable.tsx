"use client";

import { logicalRender } from "@/schema-utils";
import { Text, View } from "@react-pdf/renderer";
import React from "react";
import { FY, Group, WatchBookOrGroup, watchToBooks } from "../api";
import { PDFSoloReportingTable, ViewTransaction } from "./_SoloReportingTable";

export const PDFReportingTransactionTable: React.FC<{
  id: string;
  fy: FY;
  watch: WatchBookOrGroup[];
  additionalTransactions?: ViewTransaction[];
  crDescription?: string;
  drDescription?: string;
  crForwardLabel: string;
  drForwardLabel: string;
  title: string;
  forceBoth?: boolean;
  watchUpdater?: (watch: WatchBookOrGroup) => WatchBookOrGroup;
}> = ({
  id,
  watch: payload,
  additionalTransactions,
  crForwardLabel,
  drForwardLabel,
  title,
  watchUpdater,
  crDescription = "Particulars (CR)",
  fy,
  forceBoth,
  drDescription = "Particulars (DR)",
}) => {
  const getGroupData = (id: string) => {
    const group = fy.groups.filter((g) => g.id === id);

    return group[0] as Group;
  };

  const watchPayload: WatchBookOrGroup[] = watchToBooks(payload, getGroupData);

  const watch = watchUpdater
    ? watchPayload.map((w) => watchUpdater(w))
    : watchPayload;

  const additionalCRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance > 0)
    : [];
  const additionalDRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance < 0)
    : [];

  const creditWatch = watch.filter((w) => w.balance > 0);

  const debitWatch = watch.filter((w) => w.balance < 0);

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
    total === 0
      ? undefined
      : total >= 1
      ? {
          name: crForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const crLastTransaction: ViewTransaction | undefined =
    total === 0
      ? undefined
      : total <= -1
      ? {
          name: drForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const lastCrTransLen = crLastTransaction ? 1 : 0;
  const lastDrTransLen = drLastTransaction ? 1 : 0;

  const drtTransCount = debitWatch.length + additionalDRTransactions.length;
  const crTransCount = creditWatch.length + additionalCRTransactions.length;

  const renderBoth = crTransCount !== 0 && drtTransCount !== 0;

  const renderDROnly = drtTransCount !== 0;
  const renderCROnly = crTransCount !== 0;

  if (renderBoth || forceBoth) {
    const crTransCount =
      lastCrTransLen + creditWatch.length + additionalCRTransactions.length;
    const drtTransCount =
      lastDrTransLen + debitWatch.length + additionalDRTransactions.length;

    return (
      <View
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          padding: "16px",
          border: "1px solid #000",
          width: "100%",
        }}
        wrap={false}
      >
        <Text style={{ textAlign: "center" }}>{title}</Text>
        <View
          style={{
            display: "flex",
            flexDirection: "row",
            gap: "16px",
          }}
        >
          <PDFSoloReportingTable
            id={id + "dr-table"}
            watch={debitWatch}
            renderGrowth={drtTransCount < crTransCount}
            additionalTransactions={additionalDRTransactions}
            lastTransaction={drLastTransaction}
            description={drDescription}
          />
          <PDFSoloReportingTable
            id={id + "cr-table"}
            renderGrowth={drtTransCount > crTransCount}
            watch={creditWatch}
            additionalTransactions={additionalCRTransactions}
            lastTransaction={crLastTransaction}
            description={crDescription}
          />
        </View>
      </View>
    );
  } else
    return (
      <>
        {logicalRender(
          !renderCROnly,
          <PDFSoloReportingTable
            card
            id={id + "dr-table"}
            watch={debitWatch}
            renderGrowth={true}
            additionalTransactions={additionalDRTransactions}
            title={title}
            description={drDescription}
          />
        )}
        {logicalRender(
          !renderDROnly,
          <PDFSoloReportingTable
            card
            id={id + "cr-table"}
            renderGrowth={true}
            watch={creditWatch}
            additionalTransactions={additionalCRTransactions}
            title={title}
            description={crDescription}
          />
        )}
      </>
    );
};
