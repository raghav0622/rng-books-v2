"use client";

import { tokens } from "@/core/theme/theme";
import { Box } from "@/components/ui";

/** The app mark: a brass ledger with a T-account on its cover, on umber. The icons in public/ are drawn from it. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <Box
      sx={{
        width: size,
        height: size,
        borderRadius: size * 0.26 + "px",
        background: tokens.umberGradient,
        display: "grid",
        placeItems: "center",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,.16), 0 1px 2px rgba(52,40,20,.3)",
        flexShrink: 0,
      }}
    >
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M4.5 4.75A2.25 2.25 0 0 1 6.75 2.5H18.5a1 1 0 0 1 1 1v13.25H6.75a2.25 2.25 0 0 0-2.25 2.25V4.75Z" fill="#E6BE6E" />
        <path d="M19.5 16.75v4.5H6.75A2.25 2.25 0 0 1 4.5 19" stroke="#E6BE6E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8.5 6.75h7.5M12.25 6.75v6.25" stroke="#3B3024" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </Box>
  );
}
