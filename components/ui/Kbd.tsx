import { tokens } from "@/core/theme/theme";
import type { ReactNode } from "react";
import { Box } from "./blocks";

/** A key of the keyboard; `big` where the keys are what is read. */
export function Kbd({ big, children }: { big?: boolean; children: ReactNode }) {
  return (
    <Box
      component="kbd"
      sx={{
        flexShrink: 0,
        minWidth: big ? 24 : undefined,
        px: big ? "7px" : "5px",
        py: big ? "2px" : "1px",
        textAlign: "center",
        border: `1px solid ${tokens.line}`,
        borderBottom: `${big ? 2 : 1}px solid ${tokens.lineStrong}`,
        borderRadius: "5px",
        bgcolor: tokens.soft,
        color: big ? "text.primary" : "text.secondary",
        fontFamily: "inherit",
        fontSize: big ? 12 : 11,
        fontWeight: 600,
        lineHeight: 1.45,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </Box>
  );
}
