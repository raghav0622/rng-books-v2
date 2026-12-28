"use client";

import { tokens } from "@/core/theme/theme";
import { SxProps, Theme } from "@mui/material";
import { Box } from "@/components/ui";
import { ReactNode } from "react";

/** The first letter of a company or book (or an icon) in bronze, on a light plate. */
export function Monogram({ name, size = 36, sx, children }: { name?: string; size?: number; sx?: SxProps<Theme>; children?: ReactNode }) {
  return (
    <Box
      aria-hidden
      sx={[
        {
          width: size,
          height: size,
          flexShrink: 0,
          borderRadius: "8px",
          display: "grid",
          placeItems: "center",
          fontWeight: 600,
          fontSize: Math.round(size * 0.43),
          lineHeight: 1,
          color: tokens.bronze,
          background: "linear-gradient(180deg, #FBF8F2 0%, #F2ECDF 100%)",
          boxShadow: "inset 0 0 0 1px rgba(124,85,20,.13)",
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children ?? name?.trim()[0]?.toUpperCase()}
    </Box>
  );
}
