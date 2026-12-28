"use client";

import { tokens } from "@/core/theme/theme";
import { Stack } from "@/components/ui";
import { ReactNode } from "react";

/** Icon buttons that belong together, in one frame. What deletes stands last, behind a thin line. */
export function IconToolbar({ size = 34, children }: { size?: number; children: ReactNode }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.25}
      sx={{
        flexShrink: 0,
        px: "3px",
        py: "2px",
        border: `1px solid ${tokens.edge}`,
        borderRadius: "10px",
        bgcolor: "#fff",
        boxShadow: tokens.shadowSm,
        "& > *": { flexShrink: 0 },
        "& .MuiIconButton-root": { width: size, height: size, borderRadius: "7px", fontSize: size > 32 ? 19 : 18 },
        // The frame is theirs together: a button with words needs none of its own.
        "& .MuiButton-outlined": { color: "#5C5245", borderColor: "transparent", boxShadow: "none", bgcolor: "transparent", "&:hover": { bgcolor: tokens.hover } },
        "&:has(> [data-danger])::before": { content: '""', order: 1, width: "1px", height: 18, mx: 0.5, bgcolor: tokens.lineStrong },
        "&:empty": { display: "none" },
      }}
    >
      {children}
    </Stack>
  );
}
