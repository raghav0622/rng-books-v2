"use client";

import { IconButton, Tip } from "@/components/ui";
import { CalculatorDialog } from "@/core/windows";
import { CalculateOutlined } from "@mui/icons-material";
import type { SxProps, Theme } from "@mui/material";
import { useState } from "react";
import type { EntryForm } from "./useEntryForm";

/** GST, TDS, a cash count: a button for the Amount box, and the window whose answer goes into the form. */
export function useAmountCalculator(form: EntryForm, onDone?: () => void) {
  const [open, setOpen] = useState(false);
  return {
    button: (sx?: SxProps<Theme>) => (
      <Tip title="Calculators">
        <IconButton aria-label="Calculators" tabIndex={-1} onClick={() => setOpen(true)} sx={sx}>
          <CalculateOutlined />
        </IconButton>
      </Tip>
    ),
    // Beside the box, not in it: inside, its own boxes would take themselves for the Amount.
    window: open ? (
      <CalculatorDialog
        onClose={() => setOpen(false)}
        onUse={({ amount, entry }) => {
          form.take(amount, entry);
          setOpen(false);
          onDone?.();
        }}
      />
    ) : null,
  };
}
