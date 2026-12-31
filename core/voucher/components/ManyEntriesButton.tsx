"use client";

import { ToolbarRow, useInToolbarMenu } from "@/components/ToolbarMenu";
import { Tip } from "@/components/ui";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { useKeyboard } from "@/core/keyboard/keyboardContext";
import { PlaylistAddOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";

/** Opens the list to type many entries in one go: of this book, or of any. */
export function ManyEntriesButton({ book }: { book?: { id: string; locked?: boolean } }) {
  const keyboard = useKeyboard();
  const inMenu = useInToolbarMenu();
  const hasKeyboard = useHasKeyboard();
  if (!keyboard?.canAddEntry || book?.locked) return null;
  const open = () => keyboard.openMany(book?.id ?? null);
  if (inMenu) return <ToolbarRow icon={<PlaylistAddOutlined />} label="Many entries" onClick={open} />;
  return (
    <Tip title={`Type many entries, save them together${hasKeyboard ? " (Shift + N)" : ""}`}>
      <Button size="small" variant={book ? "text" : "outlined"} startIcon={<PlaylistAddOutlined />} onClick={open} sx={{ whiteSpace: "nowrap", ...(book ? { height: 34, px: 1 } : { height: 40 }) }}>
        Many entries
      </Button>
    </Tip>
  );
}
