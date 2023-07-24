"use client";

import { Edit } from "@mui/icons-material";
import { IconButton, Stack } from "@mui/material";
import * as React from "react";
import { useFYState } from "../api";
import { ReportingTransactionTable } from "./ReportingTransactionTable";
import { useUpdateCapitalModal } from "./_Modal_Capital_UpdateBackForward";

const EditButton: React.FC = () => {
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

export function CapitalReport() {
  const { capital, name } = useFYState();

  return (
    <Stack gap={2}>
      <ReportingTransactionTable
        id="report-capital"
        action={<EditButton />}
        title={`Capital Account for ${name}`}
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
    </Stack>
  );
}
