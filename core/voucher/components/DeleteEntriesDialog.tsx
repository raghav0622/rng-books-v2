"use client";

import { ShortcutIconButton } from "@/components";
import { DeleteSweepOutlined } from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { useYearContext } from "../../year/context";
import type { BookEntry } from "../_schema";
import { entriesExceptOpening } from "../bulkDelete";
import { useDeleteEntries } from "../UndoDelete";

/** Asks once, then deletes the given entries in one save (Undo for a few seconds). */
export function DeleteEntriesDialog({
  entries,
  open,
  title,
  note,
  onClose,
  onDone,
}: {
  entries: BookEntry[];
  open: boolean;
  title: string;
  note?: string;
  onClose: () => void;
  onDone?: () => void;
}) {
  const removeMany = useDeleteEntries();
  const [busy, setBusy] = useState(false);
  const count = entries.length;
  const linked = entries.filter((row) => !!row.secondaryBook).length;

  const confirm = async () => {
    setBusy(true);
    const ok = await removeMany(entries);
    setBusy(false);
    if (ok) {
      onClose();
      onDone?.();
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 800 }}>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2">
          {count === 0
            ? "There is no entry to delete."
            : `${count} ${count === 1 ? "entry" : "entries"} will be deleted.`}
          {note ? ` ${note}` : ""}
        </Typography>
        {linked > 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {linked} of them also leave the other book they were made with.
          </Typography>
        ) : null}
        {count > 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            You can press Undo for a few seconds after.
          </Typography>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit" disabled={busy}>
          Cancel
        </Button>
        <Button variant="contained" color="error" onClick={confirm} disabled={busy || count === 0}>
          {busy ? "Deleting..." : `Delete ${count}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Toolbar button: delete every entry of a book but its opening balance. */
export function ClearBookEntriesButton({ book }: { book: { id: string; name: string; locked?: boolean } }) {
  const { ensureBookEntries, snapshotFy } = useYearContext();
  const [rows, setRows] = useState<BookEntry[] | null>(null);
  if (book.locked) return null;

  const openDialog = async () => {
    try {
      await ensureBookEntries(book.id);
    } catch {
      // The dialog then counts what is already open.
    }
    const fy = snapshotFy();
    const found = [...(fy?.accounts ?? []), ...(fy?.ledgers ?? [])].find((row) => row.id === book.id);
    setRows(entriesExceptOpening((found?.transactions ?? []) as BookEntry[]));
  };

  return (
    <>
      <ShortcutIconButton title="Delete all entries except opening" color="error" size="small" onClick={openDialog}>
        <DeleteSweepOutlined fontSize="inherit" />
      </ShortcutIconButton>
      <DeleteEntriesDialog
        open={rows !== null}
        entries={rows ?? []}
        title={`Delete entries of ${book.name}?`}
        note="The opening balance stays."
        onClose={() => setRows(null)}
      />
    </>
  );
}
