"use client";

import { currency } from "@/schema-utils";
import {
  Card,
  CardActionArea,
  CardActions,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import Link from "next/link";
import * as React from "react";
import { useFYWatch } from "../../state";
import { useLedgerAPI } from "../_api";
import LedgerToolbar from "./LedgerToolbar";

export const LedgerCard: React.FC<{
  ledger: string;
}> = ({ ledger }) => {
  const { getLedgerState } = useLedgerAPI();
  const watch = getLedgerState(ledger);
  const fy = useFYWatch();

  const href = "/company/" + fy.id + "/ledger/" + watch.id;

  return (
    <Card
      sx={{
        borderColor: "#bbb",
        borderWidth: "0.5px",
        borderStyle: "solid",
        flex: "0 0 auto",
        minWidth: "16rem",
      }}
    >
      <CardActionArea LinkComponent={Link} href={href}>
        <CardContent sx={{ height: "100%" }}>
          <Stack gap={1}>
            <Typography variant="h6" noWrap textAlign={"center"}>
              {watch.name}
            </Typography>
            <Stack sx={{ p: 1.5, border: 1, borderColor: "divider" }}>
              <Typography variant="subtitle1" noWrap>
                {currency(watch.balance, true)}
              </Typography>
            </Stack>
          </Stack>
        </CardContent>
      </CardActionArea>
      <CardActions sx={{ display: "flex" }}>
        <LedgerToolbar ledger={watch} />
      </CardActions>
    </Card>
  );
};
