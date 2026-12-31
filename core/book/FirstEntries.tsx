"use client";

import { useTightLayout } from "@/components/LongList";
import { EmptyState } from "@/components/PageHeader";
import { Stack } from "@/components/ui";
import type { AccountBook } from "../account/_schema";
import { BankMatchButton } from "../bank/BankMatchButton";
import { bookKind } from "../insights/classify";
import { useFYWatch } from "../state";
import { tokens } from "../theme/theme";
import type { BookKind } from "../utils/drcr";
import type { Book } from "../voucher/_book-api";
import { ManyEntriesButton } from "../voucher/components/ManyEntriesButton";
import { ImportTransactionsButton } from "../voucher/components/ImportTransactionsDialog";

/** A book with nothing but perhaps its opening balance: how its entries can come in, all at once. Where the buttons for it are in sight above, they are named; else they are here. */
export function FirstEntries({ book, kind }: { book: Book; kind: BookKind }) {
  const fy = useFYWatch();
  const inMenu = useTightLayout();
  if (book.locked || fy.locked) return <EmptyState title="No entries">{book.name} was not used this year.</EmptyState>;
  if (kind === "ledger") return <EmptyState title="No entries yet">What you post with {book.name} comes here.</EmptyState>;
  const bank = ["bank", "od"].includes(bookKind(book, fy.groups));
  if (!inMenu)
    return (
      <EmptyState title="No entries yet">
        {bank ? <><b>Match bank</b> brings them all from the bank’s statement, <b>Import Excel</b> from a file of your own.</> : <><b>Import Excel</b> brings them all from a file, or type them with <b>Many entries</b>.</>}
      </EmptyState>
    );
  return (
    <EmptyState
      title="No entries yet"
      action={
        <Stack
          direction="row"
          flexWrap="wrap"
          justifyContent="center"
          gap={0.75}
          sx={{ "& > .MuiButton-root": { height: 44, px: 1.75, fontSize: 14.5, color: "text.primary", bgcolor: "#fff", "@media (hover: hover)": { "&:hover": { bgcolor: tokens.glow } } } }}
        >
          {bank ? <BankMatchButton account={book as AccountBook} label="Match bank statement" /> : null}
          <ManyEntriesButton book={book} />
          <ImportTransactionsButton fixedBook={{ id: book.id, name: book.name, recordType: book.recordType, locked: book.locked }} />
        </Stack>
      }
    >
      {bank ? "Bring them all from the bank’s statement (PDF, Excel or CSV), or from an Excel file of your own." : "Bring them all from an Excel file, or post them one by one."}
    </EmptyState>
  );
}
