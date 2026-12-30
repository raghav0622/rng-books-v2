"use client";

import { Box, CloseButton, Typography } from "@/components/ui";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { DialogTitle } from "@mui/material";

export type EntryHeadProps = { title: string; /** Whose books these are, where no page behind it says so. */ note?: string; onClose: () => void };

/** The title of the form. What was typed is asked for by the form itself when a pull closes it. */
export function EntryHead({ title, note, onClose }: EntryHeadProps) {
  const hasKeyboard = useHasKeyboard();
  return (
    <DialogTitle component="div" data-pull-closes sx={{ display: "flex", alignItems: "center", minHeight: { xs: 56, sm: 60 }, py: { xs: 0, sm: 0 }, pt: { xs: "14px" }, pr: { sm: "60px" } }}>
      <Box sx={{ minWidth: 0 }}>
        <Box component="h2" sx={{ m: 0, font: "inherit", fontStretch: "inherit" }}>{title}</Box>
        {note ? <Typography noWrap sx={{ fontSize: 13, color: "text.secondary" }}>{note}</Typography> : null}
      </Box>
      <CloseButton tip={hasKeyboard ? "Close (Esc)" : ""} onClick={onClose} sx={{ top: 13 }} />
    </DialogTitle>
  );
}
