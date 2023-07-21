"use client";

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
import { Book, Group, useFYState } from "../api";

export const WatchCard: React.FC<{
  watch: Book | Group;
}> = ({ watch }) => {
  const fy = useFYState();

  const isBook = watch.recordType === "book";
  const href = isBook
    ? "/company/" + fy.id + "/book/" + watch.id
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
        sx={{ height: "100%", display: "flex", alignItems: "center" }}
        LinkComponent={Link}
        href={href}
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
