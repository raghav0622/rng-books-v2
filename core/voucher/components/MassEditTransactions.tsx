"use client";

import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DesktopDatePicker, LocalizationProvider } from "@mui/x-date-pickers";
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import dayjs, { Dayjs } from "dayjs";
import { useEffect, useState } from "react";
import { AccountBook, useAccountAPI, useAccountsList } from "../../account";
import { LedgerBook, useLedgerAPI, useLedgersList } from "../../ledger";
import { fireDate, isWithinDays } from "@/schema-utils";
import { useFYWatch } from "../../state";
import { Book } from "../_book-api";
import { useVoucherAPI } from "../_api";
import { BookEntry, BookType, SimpleVoucher } from "../_schema";

type LinkedBook = AccountBook | LedgerBook;

function typeOnThisBook(
  book: Book,
  voucher: SimpleVoucher,
  chosen: "CR" | "DR"
): "CR" | "DR" {
  const sameKind = voucher.primaryBookType === voucher.secondaryBookType;
  const viewingOtherSide = book.id === voucher.secondaryBook;
  if (sameKind && viewingOtherSide) {
    return chosen === "CR" ? "DR" : "CR";
  }
  return chosen;
}

export function MassEditTransactions({
  book,
  selected,
  onDone,
}: {
  book: Book;
  selected: BookEntry[];
  onDone: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [changeDate, setChangeDate] = useState(false);
  const [changeAmount, setChangeAmount] = useState(false);
  const [changeType, setChangeType] = useState(false);
  const [changeBook, setChangeBook] = useState(false);
  const [changeNote, setChangeNote] = useState(false);
  const [date, setDate] = useState<Dayjs | null>(dayjs());
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"CR" | "DR">("DR");
  const [linked, setLinked] = useState<LinkedBook | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();
  const { getVoucherState, updateSimpleVoucher, updateSpecialVoucher } =
    useVoucherAPI();
  const { fyStart, fyEnd } = useFYWatch();

  const books = [...accounts, ...ledgers].filter((item) => item.id !== book.id);

  useEffect(() => {
    if (!open) {
      return;
    }
    setChangeDate(false);
    setChangeAmount(false);
    setChangeType(false);
    setChangeBook(false);
    setChangeNote(false);
    setDate(dayjs());
    setAmount("");
    setType("DR");
    setLinked(null);
    setNote("");
    setError(null);
  }, [open]);

  const amountValue = Number(amount);
  const amountReady = !changeAmount || (amount.trim() !== "" && amountValue > 0);
  const dateReady = !changeDate || (date !== null && date.isValid());
  const bookReady = !changeBook || linked !== null;
  const somethingChanged =
    changeDate || changeAmount || changeType || changeBook || changeNote;
  const canApply = somethingChanged && amountReady && dateReady && bookReady;

  const apply = () => {
    if (!canApply || (changeDate && !date)) {
      return;
    }

    if (
      changeDate &&
      date &&
      !isWithinDays(date.toDate(), fireDate(fyStart), fireDate(fyEnd))
    ) {
      setError("That date is outside this financial year.");
      return;
    }

    let updated = 0;
    let skippedLocked = 0;
    let skippedSelf = 0;
    let skippedLink = 0;

    selected.forEach((row) => {
      const voucher = getVoucherState(row.id);
      if (!voucher) {
        skippedLocked += 1;
        return;
      }

      const primaryLocked =
        voucher.primaryBookType === "capital"
          ? false
          : voucher.primaryBookType === "account-book"
            ? Boolean(getAccountState(voucher.primaryBook)?.locked)
            : Boolean(getLedgerState(voucher.primaryBook)?.locked);

      if (primaryLocked || book.locked) {
        skippedLocked += 1;
        return;
      }

      if (voucher.transacionCategory !== "simple") {
        if (!changeDate && !changeAmount && !changeType && !changeNote) {
          skippedLink += 1;
          return;
        }
        if (changeBook) {
          skippedLink += 1;
          return;
        }
        updateSpecialVoucher(voucher, {
          amount: changeAmount ? amountValue : voucher.amount,
          date: changeDate && date ? date.toDate() : fireDate(voucher.date),
          particular: changeNote ? note : voucher.particular,
          type: changeType ? type : voucher.type,
        });
        updated += 1;
        return;
      }

      const secondary =
        voucher.secondaryBookType === "account-book"
          ? getAccountState(voucher.secondaryBook)
          : getLedgerState(voucher.secondaryBook);

      if (!secondary || secondary.locked) {
        skippedLocked += 1;
        return;
      }

      let secondaryBook = voucher.secondaryBook;
      let secondaryBookType: BookType = voucher.secondaryBookType;

      if (changeBook && linked) {
        if (
          linked.id === voucher.primaryBook &&
          linked.recordType === voucher.primaryBookType
        ) {
          skippedSelf += 1;
          return;
        }
        if (linked.locked) {
          skippedLocked += 1;
          return;
        }
        secondaryBook = linked.id;
        secondaryBookType = linked.recordType;
      }

      updateSimpleVoucher(voucher, {
        amount: changeAmount ? amountValue : voucher.amount,
        date: changeDate && date ? date.toDate() : fireDate(voucher.date),
        particular: changeNote ? note : voucher.particular,
        type: changeType ? typeOnThisBook(book, voucher, type) : voucher.type,
        secondaryBook,
        secondaryBookType,
      });
      updated += 1;
    });

    const parts = [`Updated ${updated}.`];
    if (skippedLocked > 0) {
      parts.push(`${skippedLocked} skipped because a book is locked.`);
    }
    if (skippedSelf > 0) {
      parts.push(`${skippedSelf} skipped because a book cannot link to itself.`);
    }
    if (skippedLink > 0) {
      parts.push(
        `${skippedLink} opening or closing entries skipped because only the linked book was changed.`
      );
    }

    if (updated === 0) {
      setError(parts.join(" "));
      return;
    }

    setOpen(false);
    onDone(parts.join(" "));
  };

  return (
    <>
      <Button
        size="small"
        variant="contained"
        disabled={selected.length === 0}
        onClick={() => setOpen(true)}
      >
        Mass edit{selected.length > 0 ? ` (${selected.length})` : ""}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Mass edit {selected.length} transactions</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Turn on a field to replace it on every selected entry. Other
              fields stay as they are. Changes save immediately.
            </Typography>
            {error ? <Alert severity="warning">{error}</Alert> : null}
            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <Stack direction="row" spacing={2} alignItems="center">
                <FormControlLabel
                  control={
                    <Switch
                      checked={changeDate}
                      onChange={(event) => setChangeDate(event.target.checked)}
                    />
                  }
                  label="Date"
                />
                <DesktopDatePicker
                  disabled={!changeDate}
                  value={date}
                  onChange={setDate}
                  format="DD-MM-YY"
                  minDate={dayjs(fireDate(fyStart))}
                  maxDate={dayjs(fireDate(fyEnd))}
                  slotProps={{ textField: { size: "small", fullWidth: true } }}
                />
              </Stack>
            </LocalizationProvider>
            <Stack direction="row" spacing={2} alignItems="center">
              <FormControlLabel
                control={
                  <Switch
                    checked={changeAmount}
                    onChange={(event) => setChangeAmount(event.target.checked)}
                  />
                }
                label="Amount"
              />
              <TextField
                size="small"
                fullWidth
                type="number"
                disabled={!changeAmount}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                error={changeAmount && !amountReady}
                helperText={
                  changeAmount && !amountReady ? "Enter an amount above zero." : " "
                }
              />
            </Stack>
            <Stack direction="row" spacing={2} alignItems="center">
              <FormControlLabel
                control={
                  <Switch
                    checked={changeType}
                    onChange={(event) => setChangeType(event.target.checked)}
                  />
                }
                label="Type"
              />
              <Autocomplete
                disabled={!changeType}
                fullWidth
                options={["DR", "CR"] as const}
                value={type}
                onChange={(_, value) => {
                  if (value) {
                    setType(value);
                  }
                }}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="DR or CR" />
                )}
              />
            </Stack>
            <Stack direction="row" spacing={2} alignItems="center">
              <FormControlLabel
                control={
                  <Switch
                    checked={changeBook}
                    onChange={(event) => setChangeBook(event.target.checked)}
                  />
                }
                label="Linked book"
              />
              <Autocomplete
                disabled={!changeBook}
                fullWidth
                options={books}
                groupBy={(option) =>
                  option.recordType === "account-book" ? "Accounts" : "Ledgers"
                }
                getOptionLabel={(option) => option.name}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                value={linked}
                onChange={(_, value) => setLinked(value)}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Account or ledger" />
                )}
              />
            </Stack>
            <Stack direction="row" spacing={2} alignItems="flex-start">
              <FormControlLabel
                control={
                  <Switch
                    checked={changeNote}
                    onChange={(event) => setChangeNote(event.target.checked)}
                  />
                }
                label="Note"
                sx={{ mt: 1 }}
              />
              <TextField
                size="small"
                fullWidth
                disabled={!changeNote}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Leave empty to clear the note"
              />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={!canApply} onClick={apply}>
            Apply
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
