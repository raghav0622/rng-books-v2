"use client";

import { Grid } from "@mui/material";
import { useFYState, useReportData } from "../api";
import { useUpdateCapitalModal } from "../components";

import { Edit } from "@mui/icons-material";
import { IconButton } from "@mui/material";
import * as React from "react";
import { ReportingTransactionTable } from "../report-components";

const EditCapitalButton: React.FC = () => {
  const { open: openModal, content } = useUpdateCapitalModal();

  return (
    <>
      <IconButton
        onClick={async () => {
          openModal();
        }}
      >
        <Edit />
      </IconButton>
      {content}
    </>
  );
};

export default function ReportPage() {
  const fy = useFYState();
  const { primaryCapitalGroups, capital, balanceSheetWatch, bsGroupsWatchBs } =
    useReportData(fy);
  return (
    <Grid maxWidth="md" container mx="auto" my={4} spacing={2}>
      {primaryCapitalGroups.map((group) => (
        <ReportingTransactionTable
          id={"report-capital-groups-" + group.id}
          title={group.name}
          watch={group.watch}
          crForwardLabel="Net Cr"
          drForwardLabel="Net Dr"
        />
      ))}
      <ReportingTransactionTable
        id="report-capital"
        action={<EditCapitalButton />}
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
        forceBoth
      />
      <ReportingTransactionTable
        id="report-balance-sheet"
        title={`Balance Sheet`}
        watch={balanceSheetWatch}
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
        forceBoth
      />
      {bsGroupsWatchBs.map((group) => (
        <ReportingTransactionTable
          id={"report-bs-groups-" + group.id}
          title={group.name}
          watch={group.watch}
          watchUpdater={(w) => ({
            ...w,
            balance: w.type === "Ledger" ? -w.balance : w.balance,
          })}
          crDescription="Assets"
          drDescription="Liabilites"
          crForwardLabel="Net Cr"
          drForwardLabel="Net Dr"
        />
      ))}
    </Grid>
  );
}
