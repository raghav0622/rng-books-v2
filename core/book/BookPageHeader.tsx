"use client";

import { HEADER_HEIGHT } from "@/core/layout/constants";
import { money } from "@/core/utils/drcr";
import { Box, Stack, Typography } from "@mui/material";
import { ReactNode } from "react";
import { BookDetail, BookDetailsBar } from "./BookDetails";

/**
 * Sticky book header: name and balance on the first line, the book's actions
 * in a pill bar. On phones the action bar drops to its own scrollable row.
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
  const positive = balance >= 0;

  return (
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
        px: { xs: 1.5, sm: 2, md: 3 },
        py: { xs: 1, md: 1.25 },
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        gap={{ xs: 1, sm: 2 }}
        alignItems={{ xs: "stretch", sm: "center" }}
        sx={{ maxWidth: 1536, mx: "auto" }}
      >
        <Stack direction="row" alignItems="center" spacing={{ xs: 1, sm: 1.25 }} sx={{ minWidth: 0, flex: 1 }}>
          <Box
            sx={{
              display: "grid",
              "@media (max-width: 359px)": { display: "none" },
              width: { xs: 34, sm: 40 },
              height: { xs: 34, sm: 40 },
              flexShrink: 0,
              borderRadius: 2.5,
              placeItems: "center",
              fontWeight: 800,
              fontSize: { xs: 15, sm: 17 },
              color: "#fff",
              background: "linear-gradient(135deg, #A1A1AA 0%, #71717A 100%)",
              boxShadow: "0 8px 18px -10px rgba(0,0,0,.35)",
            }}
          >
            {name?.[0]?.toUpperCase()}
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              sx={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: 1,
                textTransform: "uppercase",
                color: "text.secondary",
                lineHeight: 1.2,
              }}
            >
              {kind}
            </Typography>
            <Typography noWrap sx={{ fontWeight: 800, fontSize: { xs: 15, sm: 16, md: 18 }, letterSpacing: -0.3 }}>
              {name}
            </Typography>
          </Box>
          <Box sx={{ textAlign: "right", flexShrink: 0 }}>
            <Typography
              sx={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: 1,
                textTransform: "uppercase",
                color: "text.secondary",
                lineHeight: 1.2,
              }}
            >
              Balance
            </Typography>
            <Typography
              sx={{
                fontWeight: 800,
                fontSize: { xs: 14.5, sm: 16, md: 19 },
                letterSpacing: -0.4,
                whiteSpace: "nowrap",
                color: positive ? "success.main" : "error.main",
              }}
            >
              {money(balance, kind === "Account" ? "account" : "ledger")}
            </Typography>
          </Box>
        </Stack>
        <Stack
          direction="row"
          alignItems="center"
          spacing={0.25}
          sx={{
            alignSelf: { xs: "stretch", sm: "center" },
            justifyContent: { xs: "space-around", sm: "flex-start" },
            border: 1,
            borderColor: "divider",
            borderRadius: 3,
            bgcolor: "background.default",
            px: 0.5,
            py: 0.25,
            overflowX: "auto",
            scrollbarWidth: "none",
            "&::-webkit-scrollbar": { display: "none" },
            "& > *": { flexShrink: 0 },
            "& .MuiIconButton-root": { width: 34, height: 34, fontSize: 19 },
            "&:empty": { display: "none" },
          }}
        >
          {children}
        </Stack>
      </Stack>
      {details ? <BookDetailsBar details={details} /> : null}
    </Box>
  );
}
