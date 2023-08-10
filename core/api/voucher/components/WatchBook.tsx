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
        borderColor: "#bbb",
        borderWidth: "0.5px",
        borderStyle: "solid",
        flex: "0 0 auto",
        p: 1,
      }}
    >
      <Stack gap={0.5}>
        <Typography variant="body2" noWrap fontWeight={700}>
          {name}
        </Typography>

        <Typography variant="caption" noWrap>
          {currency(balance, true)}
        </Typography>
      </Stack>
    </Card>
  );
};
