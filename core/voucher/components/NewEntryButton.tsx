"use client";

import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { useKeyboard } from "@/core/keyboard/keyboardContext";
import { Add } from "@mui/icons-material";
import { Button, SxProps, Theme } from "@mui/material";
import { Tip } from "@/components/ui";

/**
 * The one "New entry" button, the same on every page of an open year: beside
 * the title on phones, in the top bar on wide screens. Nothing in a locked year.
 */
export function NewEntryButton({ bookId, sx }: { bookId?: string; sx?: SxProps<Theme> }) {
  const keyboard = useKeyboard();
  const hasKeyboard = useHasKeyboard();
  if (!keyboard?.canAddEntry) return null;
  return (
    <Tip title={hasKeyboard ? "New entry (N)" : ""}>
      <Button
        variant="contained"
        size="small"
        startIcon={<Add />}
        onClick={() => keyboard.openEntry(bookId ? { bookId } : undefined)}
        sx={[
          { height: 40, px: 1.75, flexShrink: 0, whiteSpace: "nowrap", "& .MuiButton-startIcon": { mr: "5px" } },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        New entry
      </Button>
    </Tip>
  );
}
