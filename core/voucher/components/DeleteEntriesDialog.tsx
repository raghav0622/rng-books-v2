"use client";

import { ShortcutIconButton } from "@/components";
import { DeleteSweepOutlined } from "@mui/icons-material";
import { Button, Checkbox, DialogActions, DialogContent, DialogTitle, FormControlLabel } from "@mui/material";
import { Dialog, Typography } from "@/components/ui";
import { useYearNames } from "../../company/_api";
import { useTwinEntry } from "../../year/otherYear";
import { useState } from "react";
import { useYearContext } from "../../year/context";
import type { BookEntry, Twin } from "../_schema";
import { entriesExceptOpening } from "../bulkDelete";
import { useDeleteEntries } from "../UndoDelete";

/** Asks once, then deletes the given entries in one save (Undo for a few seconds). */
export function DeleteEntriesDialog({
  entries,
  open,
  title,
  note,
  twin,
  onClose,
  onDone,
}: {
  entries: BookEntry[];
  open: boolean;
  title: string;
  note?: string;
  /** The same payment in another company, which can go too. */
  twin?: Twin | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const removeMany = useDeleteEntries();
  const [busy, setBusy] = useState(false);
  const [both, setBoth] = useState(true);
  const names = useYearNames();
  const other = useTwinEntry(open ? twin : null);
  const there = names.get(twin?.year ?? "") ?? "the other company";
  const reachable = !!other.entry && !other.fy?.locked;
  const stay = twin ? 0 : entries.filter((entry) => entry.twin).length;
  const count = entries.length;
  const linked = entries.some((row) => !!row.secondaryBook);

  const confirm = async () => {
    setBusy(true);
    const ok = await removeMany(entries, both && reachable ? { year: other.year!, entry: other.entry! } : undefined);
    setBusy(false);
    if (ok) {
      onClose();
      onDone?.();
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2">
          {count === 0
            ? "There is no entry to delete."
            : `${count} ${count === 1 ? "entry" : "entries"} will be deleted${linked ? `, also from the other book${count === 1 ? "" : "s"}` : ""}.`}
          {note ? ` ${note}` : ""}
          {stay ? ` ${stay === 1 ? "One of them is" : `${stay} of them are`} in another company too: there ${stay === 1 ? "it stays" : "they stay"}.` : ""}
        </Typography>
        {twin && !other.gone ? (
          reachable ? (
            <FormControlLabel
              control={<Checkbox checked={both} onChange={(event) => setBoth(event.target.checked)} />}
              label={<Typography sx={{ fontWeight: 600 }}>Delete it in {there} too</Typography>}
              sx={{ mt: 1, minHeight: 44 }}
            />
          ) : (
            <Typography variant="body2" sx={{ mt: 1 }}>
              {other.status === "loading" || !other.status ? `Looking in ${there}…` : `It stays in ${there}: ${other.fy?.locked ? "that year is locked" : "its books are not on this device yet"}.`}
            </Typography>
          )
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
          {busy ? "Deleting…" : `Delete ${count}`}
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
