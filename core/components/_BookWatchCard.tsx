"use client";

import { useFYState } from "@/core/api/state";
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
import { Book } from "../api/book/_schema";

export const BookWatchCard: React.FC<{
  book: Book;
}> = ({ book }) => {
  if (!!!book) return null;
  const fy = useFYState();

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
        href={"/company/" + fy.id + "/book/" + book.id}
      >
        <CardContent>
          <Stack gap={2}>
            <Stack>
              <Typography variant="h6" noWrap>
                {book.name}
              </Typography>
              <Typography variant="body1" noWrap>
                {currency(book.balance, true)}
              </Typography>
            </Stack>
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );
};
