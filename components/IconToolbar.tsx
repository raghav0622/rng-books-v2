"use client";

import { tokens } from "@/core/theme/theme";
import { Stack } from "@/components/ui";
import { ReactNode } from "react";

/** Icon buttons that belong together, on one ground. What deletes stands last, behind a thin line. */
export function IconToolbar({ size = 34, children }: { size?: number; children: ReactNode }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.25}
      sx={{
        flexShrink: 0,
        p: "3px",
        borderRadius: "12px",
        bgcolor: tokens.soft,
        "& > *": { flexShrink: 0 },
        "& .MuiIconButton-root": { width: size, height: size, borderRadius: "9px", fontSize: size > 32 ? 19 : 18 },
        // The ground is theirs together: a button with words needs none of its own.
        "& .MuiButton-outlined": { color: tokens.inkSoft, borderColor: "transparent", boxShadow: "none", bgcolor: "transparent" },
        "& .MuiIconButton-root:hover, & .MuiButton-root:hover": { bgcolor: "#fff" },
        "&:has(> [data-danger])::before": { content: '""', order: 1, width: "1px", height: 18, mx: 0.5, bgcolor: tokens.lineStrong },
        "&:empty": { display: "none" },
      }}
    >
      {children}
    </Stack>
  );
}
