"use client";

import { usePhoneLayout, useTightLayout } from "@/components/LongList";
import { IconToolbar } from "@/components/IconToolbar";
import { Monogram } from "@/components/Monogram";
import { ToolbarMenu } from "@/components/ToolbarMenu";
import { HEADER_HEIGHT } from "@/core/layout/constants";
import { money } from "@/core/utils/drcr";
import { NewEntryButton } from "@/core/voucher/components/NewEntryButton";
import { Box, Stack, Typography } from "@/components/ui";
import { ReactNode } from "react";
import { BookDetail, BookDetailsBar } from "./BookDetails";

const label = { fontSize: 12.5, color: "text.secondary", lineHeight: 1.3 } as const;

/**
 * Sticky book header. Phones: name over balance, then "New entry" and one ⋮
 * with the book's actions. Wide screens: the actions are icons in one frame,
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
              <Typography component="h1" noWrap title={name} sx={{ fontWeight: 700, fontSize: 16.5, letterSpacing: "-0.015em", lineHeight: 1.25 }}>
                {name}
              </Typography>
              <Typography noWrap sx={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3, color }}>
                {amount}
              </Typography>
            </Box>
            <NewEntryButton />
            {menu}
          </Stack>
        ) : (
          <Stack direction="row" gap={2} alignItems="center" sx={{ maxWidth: 1536, mx: "auto" }}>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0, flex: 1 }}>
              <Monogram name={name} size={40} />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography component="h1" noWrap title={name} sx={{ fontWeight: 700, fontSize: 19, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                  {name}
                </Typography>
                <Typography sx={label}>{kind}</Typography>
              </Box>
              <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 20, letterSpacing: "-0.015em", lineHeight: 1.2, whiteSpace: "nowrap", color }}>
                  {amount}
                </Typography>
                <Typography sx={label}>Balance</Typography>
              </Box>
            </Stack>
            {tight ? menu : <IconToolbar>{children}</IconToolbar>}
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
