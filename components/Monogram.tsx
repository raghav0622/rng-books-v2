"use client";

import { type Colour, initials } from "@/core/group/colours";
import { tokens } from "@/core/theme/theme";
import { SxProps, Theme } from "@mui/material";
import { Box } from "@/components/ui";
import { ReactNode } from "react";

/** Two letters of a book or a company on its colour, or an icon on a soft ground. */
export function Monogram({ name, size = 36, colour, sx, children }: { name?: string; size?: number; colour?: Colour; sx?: SxProps<Theme>; children?: ReactNode }) {
  return (
    <Box
      aria-hidden
      sx={[
        {
          width: size,
          height: size,
          flexShrink: 0,
          borderRadius: Math.round(size * 0.31) + "px",
          display: "grid",
          placeItems: "center",
          fontWeight: 700,
          fontStretch: "85%",
          fontSize: Math.round(size * 0.4),
          lineHeight: 1,
          color: colour?.on ?? tokens.ink,
          bgcolor: colour?.c ?? tokens.soft,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children ?? (name ? initials(name) : null)}
    </Box>
  );
}
