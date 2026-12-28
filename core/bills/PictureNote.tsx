"use client";

import { Stack, Typography } from "@/components/ui";
import { Button, CircularProgress } from "@mui/material";
import type { Payment } from "./readPayment";

/** Says that a screenshot is being read, or that it filled in the form. */
export function PictureNote({ reading, picture, onClear }: { reading: boolean; picture: Payment | null; onClear: () => void }) {
  if (!reading && !picture) return null;
  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={1}
      role="status"
      sx={{ minHeight: 40, px: 1.5, py: 0.5, borderRadius: "10px", bgcolor: "#F5F4F1" }}
    >
      {reading ? <CircularProgress size={15} color="inherit" /> : null}
      <Typography sx={{ flex: 1, fontSize: 13.5, fontWeight: 500, lineHeight: 1.35 }}>
        {reading
          ? "Reading the picture…"
          : picture!.amount === undefined
            ? "Filled from the picture. The amount is not clear in it: type it."
            : "Filled from the picture. Check it."}
      </Typography>
      {reading ? null : (
        <Button size="small" color="inherit" onClick={onClear} sx={{ flexShrink: 0 }}>
          Clear
        </Button>
      )}
    </Stack>
  );
}
