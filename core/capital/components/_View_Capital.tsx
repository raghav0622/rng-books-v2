"use client";
import { useFYState } from "@/core/state";
import { Edit } from "@mui/icons-material";
import { Card, IconButton, Stack, Typography } from "@mui/material";
import * as React from "react";
import { useUpdateCapitalModal } from "./_Modal_UpdateBackForward";
import { ViewCapitalAccountTable } from "./_ViewTable_Capital";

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
export const CapitalSummary = () => {
  const { capital } = useFYState();

  return (
    <Card
      sx={{
        borderColor: "info.main",
        borderWidth: "0.5px",
        borderStyle: "solid",
        p: 2,
      }}
    >
      <Stack gap={2}>
        <Stack direction="row">
          <Typography variant="h6">Capital Account</Typography>
          <div style={{ flexGrow: 1 }} />
          <EditButton />
        </Stack>

        <ViewCapitalAccountTable />
      </Stack>
    </Card>
  );
};
