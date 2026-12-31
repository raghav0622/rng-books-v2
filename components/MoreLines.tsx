"use client";

import { Add } from "@mui/icons-material";
import { Button } from "@mui/material";

/** Below the lines of a form for many: they come by themselves too, this shows that there is no limit. */
export function MoreLines({ onClick }: { onClick: () => void }) {
  return (
    <Button size="small" color="inherit" startIcon={<Add />} onClick={onClick} sx={{ mt: 0.75, minHeight: 38, whiteSpace: "nowrap" }}>
      Add 10 lines
    </Button>
  );
}
