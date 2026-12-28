"use client";

import { Dialog, Typography } from "@/components/ui";
import { Button, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { ReactNode, useEffect, useState } from "react";
import { useYearContext } from "../../year/context";
import type { BookEntry, SimpleVoucher, Voucher } from "../_schema";
import { wholeOf } from "../split";

/**
 * Gives every entry of the payment that `entry` is part of, once the books that
 * have them are here. An ordinary entry gives none.
 */
export function WholePayment({
  entry,
  onClose,
  children,
}: {
  entry: Voucher | BookEntry;
  onClose: () => void;
  children: (parts: SimpleVoucher[]) => ReactNode;
}) {
  const { ensureBookEntries, snapshotFy } = useYearContext();
  // As it was when the window opened: an edit must not change it underneath.
  const [first] = useState(entry as SimpleVoucher);
  const [parts, setParts] = useState<SimpleVoucher[] | null>(first.split ? null : []);
  const [away, setAway] = useState(false);

  useEffect(() => {
    if (!first.split) return;
    let here = true;
    Promise.all([first.primaryBook, first.secondaryBook].map((id) => ensureBookEntries(id))).then(
      () => {
        const fy = snapshotFy();
        const books = [...(fy?.accounts ?? []), ...(fy?.ledgers ?? [])];
        if (here) setParts(wholeOf(first, (id) => (books.find((book) => book.id === id)?.transactions ?? []) as SimpleVoucher[]));
      },
      () => here && setAway(true)
    );
    return () => {
      here = false;
    };
  }, [ensureBookEntries, first, snapshotFy]);

  if (parts) return <>{children(parts)}</>;
  return away ? (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Part of a larger payment</DialogTitle>
      <DialogContent>
        <Typography variant="body2">Its other entries are not on this device yet. Connect to the internet, then try again.</Typography>
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={onClose}>OK</Button>
      </DialogActions>
    </Dialog>
  ) : null;
}
