"use client";

import { tokens } from "@/core/theme/theme";
import { Box } from "@mui/material";

/** The app mark: a ledger-book glyph on the brand gradient. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: size * 0.32 + "px",
        background: tokens.brandGradient,
        display: "grid",
        placeItems: "center",
        boxShadow: "0 6px 18px -6px rgba(0,0,0,.3)",
        flexShrink: 0,
      }}
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none">
        <path
          d="M5 4.5A1.5 1.5 0 0 1 6.5 3H18a1 1 0 0 1 1 1v14H6.5A1.5 1.5 0 0 0 5 19.5v-15Z"
          fill="rgba(255,255,255,.95)"
        />
        <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M9 8h6M9 11.5h4" stroke="#52525B" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </Box>
  );
}
