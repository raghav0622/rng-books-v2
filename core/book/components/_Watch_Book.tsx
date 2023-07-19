"use client";

import { WatchBookOrGroup } from "@/core/common";
import { useFYState } from "@/core/state";
import { currency } from "@/schema-utils";
import {
  Card,
  CardActionArea,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import Link from "next/link";
import * as React from "react";

export const BookWatchCard: React.FC<{
  watch: WatchBookOrGroup;
}> = ({ watch }) => {
  const fy = useFYState();
  if (watch.recordType === "group") return null;

  return (
    <Card
      sx={{
        borderColor: "primary.light",
        borderWidth: "0.5px",
        borderStyle: "solid",
      }}
    >
      <CardActionArea
        LinkComponent={Link}
        href={"/company/" + fy.id + "/book/" + watch.id}
      >
        <CardContent>
          <Stack gap={2}>
            <Stack>
              <Typography variant="h6" noWrap>
                {watch.name}
              </Typography>
              <Typography variant="body1" noWrap>
                {currency(watch.balance, true)}
              </Typography>
            </Stack>
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};
