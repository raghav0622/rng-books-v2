"use client";

import { currency, fireDateString } from "@/schema-utils";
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
import { useAccountAPI } from "../_api";
import AccountToolbar from "./AccountToolbar";

export const AccountCard: React.FC<{
  account: string;
}> = ({ account }) => {
  const { getAccountState } = useAccountAPI();
  const watch = getAccountState(account);
  const fy = useFYWatch();

  const href = "/company/" + fy.id + "/account/" + watch.id;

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
              {watch.lastTransactionDate && (
                <Typography variant="caption" noWrap>
                  Balance as on {fireDateString(watch.lastTransactionDate)}
                </Typography>
              )}
            </Stack>
          </Stack>
        </CardContent>
      </CardActionArea>
      <CardActions sx={{ display: "flex" }}>
        <AccountToolbar account={watch} />
      </CardActions>
    </Card>
  );
};
