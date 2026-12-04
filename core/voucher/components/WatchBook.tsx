"use client";

import { currency } from "@/schema-utils";
import { Card, Stack, Typography } from "@mui/material";
import * as React from "react";

export const WatchBook: React.FC<{
  name: string;
  balance: number;
}> = ({ name, balance }) => {
  return (
    <Card
      sx={{
        flex: "0 0 auto",
        px: 1.5,
        py: 1,
        borderLeft: 3,
        borderLeftColor: balance >= 0 ? "success.main" : "error.main",
      }}
    >
      <Stack gap={0.25}>
        <Typography variant="body2" noWrap fontWeight={700}>
          {name}
        </Typography>

        <Typography
          variant="caption"
          noWrap
          color={balance >= 0 ? "success.main" : "error.main"}
          fontWeight={700}
        >
          {currency(balance, true)}
        </Typography>
      </Stack>
    </Card>
  );
};
