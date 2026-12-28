"use client";

import { ShortcutIconButton } from "@/components";
import { DrawOutlined, PercentOutlined } from "@mui/icons-material";
import { useState } from "react";
import { bookKind } from "../insights/classify";
import type { InterestBook } from "../interest/InterestDialog";
import { useFYWatch } from "../state";
import { ConfirmationDialog, InterestDialog } from "../windows";

/** Books nobody owes anything in. */
const NOBODY = ["cash", "bank", "fixed", "taxes", "income", "expense", "drawings", "suspense"];

/** For a loan, a deposit or a party: interest by days, and a letter to confirm the balance. */
export function PartyTools({ book }: { book: InterestBook & { group: string } }) {
  const fy = useFYWatch();
  const [open, setOpen] = useState<"interest" | "letter" | null>(null);
  if (NOBODY.includes(bookKind(book, fy.groups))) return null;
  const close = () => setOpen(null);
  return (
    <>
      <ShortcutIconButton title="Interest" color="info" size="small" onClick={() => setOpen("interest")}>
        <PercentOutlined fontSize="inherit" />
      </ShortcutIconButton>
      <ShortcutIconButton title="Balance confirmation" color="info" size="small" onClick={() => setOpen("letter")}>
        <DrawOutlined fontSize="inherit" />
      </ShortcutIconButton>
      {open === "interest" ? <InterestDialog book={book} onClose={close} /> : null}
      {open === "letter" ? <ConfirmationDialog book={book} onClose={close} /> : null}
    </>
  );
}
