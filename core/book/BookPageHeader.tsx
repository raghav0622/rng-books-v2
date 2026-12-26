"use client";

import { usePhoneLayout, useTightLayout } from "@/components/LongList";
import { ToolbarMenu } from "@/components/ToolbarMenu";
import { HEADER_HEIGHT } from "@/core/layout/constants";
import { money } from "@/core/utils/drcr";
import { NewEntryButton } from "@/core/voucher/components/NewEntryButton";
import { Box, Stack, Typography } from "@mui/material";
import { ReactNode } from "react";
import { BookDetail, BookDetailsBar } from "./BookDetails";

const label = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 1,
  textTransform: "uppercase",
  color: "text.secondary",
  lineHeight: 1.2,
} as const;

/**
 * Sticky book header. Phones: name over balance, then "New entry" and one ⋮
 * with the book's actions. Wide screens: the actions are icons in a pill bar,
 * behind ⋮ too where that bar would leave no room for the name.
 */
export function BookPageHeader({
  kind,
  name,
  balance,
  details,
  children,
}: {
  kind: string;
  name: string;
  balance: number;
  /** Book details with copy buttons, shown under the name. */
  details?: BookDetail[];
  children: ReactNode;
}) {
  const phone = usePhoneLayout();
  const tight = useTightLayout();
  const amount = money(balance, kind === "Account" ? "account" : "ledger");
  const color = balance >= 0 ? "success.main" : "error.main";
  const menu = <ToolbarMenu label="More for this book">{children}</ToolbarMenu>;

  return (
    <>
      <Box
        sx={{
          position: "sticky",
          top: HEADER_HEIGHT,
          // Phone on its side: too little height to keep two bars pinned.
          "@media (orientation: landscape) and (max-height: 500px)": { position: "static" },
          zIndex: 10,
          bgcolor: "rgba(255,255,255,.9)",
          backdropFilter: "saturate(180%) blur(12px)",
          borderBottom: 1,
          borderColor: "divider",
          px: { xs: 1, sm: 2, md: 3 },
          py: { xs: 0.9, md: 1.25 },
        }}
      >
        {phone ? (
          <Stack direction="row" alignItems="center" spacing={0.75}>
            <Box sx={{ minWidth: 0, flex: 1, pl: 0.25 }}>
              <Typography component="h1" noWrap title={name} sx={{ fontWeight: 800, fontSize: 16, letterSpacing: -0.3, lineHeight: 1.25 }}>
                {name}
              </Typography>
              <Typography noWrap sx={{ fontWeight: 800, fontSize: 14.5, letterSpacing: -0.2, lineHeight: 1.3, color }}>
                {amount}
              </Typography>
            </Box>
            <NewEntryButton />
            {menu}
          </Stack>
        ) : (
          <Stack direction="row" gap={2} alignItems="center" sx={{ maxWidth: 1536, mx: "auto" }}>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0, flex: 1 }}>
              <Box
                sx={{
                  display: "grid",
                  width: 40,
                  height: 40,
                  flexShrink: 0,
                  borderRadius: 2.5,
                  placeItems: "center",
                  fontWeight: 800,
                  fontSize: 17,
                  color: "#fff",
                  background: "linear-gradient(135deg, #A1A1AA 0%, #71717A 100%)",
                  boxShadow: "0 8px 18px -10px rgba(0,0,0,.35)",
                }}
              >
                {name?.[0]?.toUpperCase()}
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={label}>{kind}</Typography>
                <Typography component="h1" noWrap title={name} sx={{ fontWeight: 800, fontSize: 18, letterSpacing: -0.3 }}>
                  {name}
                </Typography>
              </Box>
              <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                <Typography sx={label}>Balance</Typography>
                <Typography sx={{ fontWeight: 800, fontSize: 19, letterSpacing: -0.4, whiteSpace: "nowrap", color }}>
                  {amount}
                </Typography>
              </Box>
            </Stack>
            {tight ? menu : (
              <Stack
                direction="row"
                alignItems="center"
                spacing={0.25}
                sx={{
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 3,
                  bgcolor: "background.default",
                  px: 0.5,
                  py: 0.25,
                  "& > *": { flexShrink: 0 },
                  "& .MuiIconButton-root": { width: 34, height: 34, fontSize: 19 },
                  "&:empty": { display: "none" },
                }}
              >
                {children}
              </Stack>
            )}
          </Stack>
        )}
        {details && !phone ? <BookDetailsBar details={details} /> : null}
      </Box>
      {/* On phones this scrolls away: only the name, balance and buttons stay. */}
      {details && phone ? (
        <Box sx={{ px: { xs: 1, sm: 2 } }}>
          <BookDetailsBar details={details} />
        </Box>
      ) : null}
    </>
  );
}
