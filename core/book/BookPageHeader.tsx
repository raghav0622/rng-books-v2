"use client";

import { currency } from "@/schema-utils";
import { Box, Chip, Stack, Typography } from "@mui/material";
import { ReactNode } from "react";

export function BookPageHeader({
  kind,
  name,
  balance,
  children,
}: {
  kind: string;
  name: string;
  balance: number;
  children: ReactNode;
}) {
  return (
    <Box
      sx={{
        position: "sticky",
        top: 56,
        zIndex: 10,
        bgcolor: "background.paper",
        borderBottom: 1,
        borderColor: "divider",
        px: { xs: 2, md: 3 },
        py: 1.25,
      }}
    >
      <Stack
        direction="row"
        spacing={2}
        alignItems="center"
        sx={{ maxWidth: 1536, mx: "auto" }}
      >
        <Stack sx={{ minWidth: 0 }}>
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{ lineHeight: 1.2 }}
          >
            {kind}
          </Typography>
          <Typography variant="h6" noWrap>
            {name}
          </Typography>
        </Stack>
        <Chip
          size="small"
          color={balance >= 0 ? "success" : "error"}
          label={currency(balance, true)}
        />
        <Box sx={{ flexGrow: 1 }} />
        <Stack
          direction="row"
          alignItems="center"
          sx={{
            border: 1,
            borderColor: "divider",
            borderRadius: 2,
            bgcolor: "background.default",
            px: 0.5,
          }}
        >
          {children}
        </Stack>
      </Stack>
    </Box>
  );
}
