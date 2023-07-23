"use client";
import { currency, logicalRender } from "@/schema-utils";
import { Edit } from "@mui/icons-material";
import {
  Card,
  CardContent,
  Chip,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import * as React from "react";
import { useFYState } from "../api";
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
export const CapitalSummary = () => {
  const { capital } = useFYState();
  const difference = capital.carryForward - capital.backForward;
  return (
    <Card
      sx={{
        borderColor: "info.main",
        borderWidth: "0.5px",
        borderStyle: "solid",
      }}
    >
      <CardContent>
        <Stack direction="row" alignItems="center" gap={2}>
          <Typography variant="h6">Capital Account</Typography>

          <div style={{ flexGrow: 1 }} />

          {logicalRender(
            !(difference === 0),
            <>
              {difference > 0 ? (
                <Chip
                  color="info"
                  label={`Net Increase: ${currency(difference)}`}
                />
              ) : (
                <Chip
                  color="error"
                  label={`Net Decrease: ${currency(difference)}`}
                />
              )}
            </>
          )}
          <EditButton />
        </Stack>
      </CardContent>
    </Card>
  );
};
