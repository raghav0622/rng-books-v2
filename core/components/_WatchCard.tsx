"use client";

import { currency, logicalRender } from "@/schema-utils";
import {
  Card,
  CardActionArea,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import Link from "next/link";
import * as React from "react";
import { Book, Group, useFYState, useGroupAPI } from "../api";

export const WatchCard: React.FC<{
  watch: Book | Group;
}> = ({ watch }) => {
  const fy = useFYState();
  const { getGroupData } = useGroupAPI();
  const isBook = watch.recordType === "book";
  const isAccount = isBook && watch.type === "Account";
  const isLedger = isBook && watch.type === "Ledger";

  const href = isBook
    ? isAccount
      ? "/company/" + fy.id + "/account/" + watch.id
      : "/company/" + fy.id + "/ledger/" + watch.id
    : "/company/" + fy.id + "/group/" + watch.id;

  return (
    <Card
      sx={{
        borderColor: "#bbb",
        borderWidth: "0.5px",
        borderStyle: "solid",
        flex: "0 0 auto",
      }}
    >
      <CardActionArea
        sx={{ height: "100%", display: "flex" }}
        LinkComponent={Link}
        href={href}
      >
        <CardContent sx={{ height: "100%" }}>
          <Stack gap={2}>
            <Stack>
              <Typography variant="h6" noWrap>
                {watch.name}
              </Typography>
              <Typography variant="body1" noWrap>
                {currency(watch.balance, true)}
              </Typography>
              {logicalRender(
                !!watch.group,
                <Typography variant="caption" noWrap>
                  {
                    //@ts-expect-error
                    getGroupData(watch.group).name
                  }
                </Typography>
              )}
            </Stack>
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};
