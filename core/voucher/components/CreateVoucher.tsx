"use client";

import { KeyboardOnly, useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { APIError } from "@/rng-resource";
import { currency, fireDate, isWithinDays } from "@/schema-utils";
import { Close } from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { useAccountsList } from "../../account";
import { useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { drCr, kindOfRecord } from "../../utils/drcr";
import { alphabetical } from "../../utils/sortOrder";
import { useYearContext } from "../../year/context";
import { useVoucherAPI } from "../_api";
import { Book } from "../_book-api";
import { BookType } from "../_schema";
import { duplicateKey } from "../duplicates";
import { evaluateAmount, isSum, parseSmartDate, pastNarrations, typeFromKey } from "../keyboardEntry";

/** Values a new entry starts with (a copy, a quick entry from search). */
export type EntryPrefill = {
  date?: Date;
  secondaryBook?: string | null;
  amount?: number;
  type?: "CR" | "DR";
  particular?: string | null;
  reference?: string | null;
};

const KEEP_OPEN_KEY = "rng-books:entry-next";
const SHOW = "DD-MM-YY";

/** The last date and book used in this tab: the next entry usually follows it. */
const lastUsed: { date?: Date; bookId?: string } = {};
export const lastEntryBookId = () => lastUsed.bookId;

type Option = { id: string; name: string; recordType: string; locked?: boolean };

const readKeepOpen = () => {
  try {
    return localStorage.getItem(KEEP_OPEN_KEY) !== "0";
  } catch {
    return true;
  }
};

function BookPicker({
  label,
  options,
  value,
  onChange,
  inputRef,
  autoFocus,
}: {
  label: string;
  options: Option[];
  value: Option | null;
  onChange: (book: Option | null, picked: boolean) => void;
  inputRef: React.Ref<HTMLInputElement>;
  autoFocus?: boolean;
}) {
  return (
    <Autocomplete
      options={options}
      value={value}
      autoHighlight
      openOnFocus
      groupBy={(option) => (option.recordType === "account-book" ? "Accounts" : "Ledgers")}
      getOptionLabel={(option) => option.name}
      getOptionKey={(option) => option.id}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      onChange={(_, book, reason) => onChange(book, reason === "selectOption")}
      renderInput={(params) => (
        <TextField {...params} label={label} inputRef={inputRef} autoFocus={autoFocus} />
      )}
    />
  );
}

/**
 * New entry, made for the keyboard: Enter goes to the next box, Ctrl + Enter
 * saves from anywhere, and with "Next entry" ticked the form stays open.
 * With `fixedBook` the entry is posted in that book; without it a Book box
 * comes first.
 */
export function EntryDialog({
  fixedBook,
  defaultBookId,
  prefill,
  onClose,
}: {
  fixedBook?: Book;
  defaultBookId?: string | null;
  prefill?: EntryPrefill;
  onClose: () => void;
}) {
  const fy = useFYWatch();
  const fyStart = fireDate(fy.fyStart);
  const fyEnd = fireDate(fy.fyEnd);
  const { createSimpleVoucher, findDuplicateEntry } = useVoucherAPI();
  const { ensureBookEntries } = useYearContext();
  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();

  const books: Option[] = useMemo(
    () => [...alphabetical(accounts), ...alphabetical(ledgers)] as Option[],
    [accounts, ledgers]
  );
  const findBook = (id?: string | null) => books.find((book) => book.id === id) ?? null;

  const [book, setBook] = useState<Option | null>(
    fixedBook ?? findBook(defaultBookId ?? undefined)
  );
  const startDate = () => {
    const known =
      prefill?.date ??
      lastUsed.date ??
      (fixedBook?.lastTransactionDate ? fireDate(fixedBook.lastTransactionDate) : undefined);
    const date = known && isWithinDays(known, fyStart, fyEnd) ? known : null;
    const today = new Date();
    return date ?? (isWithinDays(today, fyStart, fyEnd) ? today : fyStart);
  };
  const [dateText, setDateText] = useState(() => dayjs(startDate()).format(SHOW));
  const [linked, setLinked] = useState<Option | null>(findBook(prefill?.secondaryBook));
  const [amountText, setAmountText] = useState(prefill?.amount ? String(prefill.amount) : "");
  const [type, setType] = useState<"CR" | "DR">(prefill?.type ?? "CR");
  const [particular, setParticular] = useState(prefill?.particular ?? "");
  const [reference, setReference] = useState(prefill?.reference ?? "");
  const [keepOpen, setKeepOpen] = useState(readKeepOpen);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ count: number; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const hasKeyboard = useHasKeyboard();
  // The duplicate the user was already warned about; saving it again goes through.
  const warnedKey = useRef<string | null>(null);

  const bookRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const linkedRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const typeRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const referenceRef = useRef<HTMLInputElement>(null);
  const order = [fixedBook ? null : bookRef, dateRef, linkedRef, amountRef, typeRef, noteRef, referenceRef].filter(
    Boolean
  ) as React.RefObject<HTMLElement>[];

  const date = parseSmartDate(dateText, { fyStart, fyEnd, base: lastUsed.date ?? startDate() });
  const dateInYear = !!date && isWithinDays(date, fyStart, fyEnd);
  const amount = evaluateAmount(amountText);
  const bookOptions = books.filter((option) => !option.locked);

  // Saving needs the linked book's entries anyway; read now they also give its past narrations.
  const linkedId = linked?.id;
  useEffect(() => {
    if (linkedId) void ensureBookEntries(linkedId).catch(() => undefined);
  }, [linkedId, ensureBookEntries]);

  // Narrations used before with the linked book, newest first: one pick fills it.
  const pastNotes = useMemo(() => {
    if (!linked) return [] as string[];
    const linesOf = (id?: string) =>
      ([...accounts, ...ledgers].find((b) => b.id === id)?.transactions ?? []) as Parameters<typeof pastNarrations>[0];
    const rows = [
      ...(fy.transactions as Parameters<typeof pastNarrations>[0]),
      ...linesOf(book?.id),
      ...linesOf(linked.id),
    ];
    return pastNarrations(rows, linked.id);
  }, [linked, book?.id, fy.transactions, accounts, ledgers]);
  const linkedOptions = books.filter((option) => option.id !== book?.id);

  const focus = (ref: React.RefObject<HTMLElement> | undefined) => {
    const element = ref?.current;
    if (!element) return;
    // The DR / CR pair: focus the one that is on.
    const target =
      element === typeRef.current
        ? element.querySelector<HTMLElement>("[aria-pressed=true]") ?? element.querySelector("button")
        : element;
    target?.focus();
    if (target instanceof HTMLInputElement) target.select();
  };
  const focusNext = (from: EventTarget | null) => {
    const at = order.findIndex(
      (ref) => ref.current === from || (ref.current?.contains(from as Node) ?? false)
    );
    if (at >= 0 && at < order.length - 1) focus(order[at + 1]);
  };

  useEffect(() => {
    // Start where the typing is needed: the book when it is not known, else the date.
    const timer = setTimeout(() => focus(!fixedBook && !book ? bookRef : dateRef), 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const problems = {
    book: !book ? "Pick the book" : book.locked ? "This book is locked" : null,
    date: !date ? "Not a date. Try 5, 5/4 or 05-04-26" : !dateInYear ? `Outside FY ${fy.name}` : null,
    linked: !linked ? "Pick the other book" : linked.id === book?.id ? "Pick a different book" : null,
    amount: amount === null ? "Not an amount" : amount <= 0 ? "More than zero" : null,
  };
  const firstProblem = (Object.keys(problems) as (keyof typeof problems)[]).find((key) => problems[key]);

  const save = async () => {
    setTouched(true);
    setError(null);
    if (busy) return;
    if (firstProblem) {
      focus({ book: bookRef, date: dateRef, linked: linkedRef, amount: amountRef }[firstProblem]);
      return;
    }
    const payload = {
      date: date!,
      amount: amount!,
      type,
      particular: particular.trim() || undefined,
      reference: reference.trim() || undefined,
      primaryBook: book!.id,
      primaryBookType: book!.recordType as BookType,
      secondaryBook: linked!.id,
      secondaryBookType: linked!.recordType as BookType,
    };
    setBusy(true);
    try {
      const key = duplicateKey(payload);
      if (warnedKey.current !== key && (await findDuplicateEntry(payload))) {
        warnedKey.current = key;
        throw new APIError(
          `${currency(payload.amount).trim()} with ${linked!.name} on ${dayjs(payload.date).format(SHOW)} is already entered. Save again to add it anyway.`
        );
      }
      warnedKey.current = null;
      await createSimpleVoucher(payload);
      lastUsed.date = payload.date;
      lastUsed.bookId = payload.primaryBook;
      if (!keepOpen) {
        onClose();
        return;
      }
      setSaved((prev) => ({
        count: (prev?.count ?? 0) + 1,
        text: `${currency(payload.amount).trim()} with ${linked!.name}`,
      }));
      setDateText(dayjs(payload.date).format(SHOW));
      setLinked(null);
      setAmountText("");
      setParticular("");
      setReference("");
      setTouched(false);
      setTimeout(() => focus(linkedRef), 30);
    } catch (err) {
      setError(err instanceof APIError ? err.message : "The entry could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      void save();
      return;
    }
    // The book lists use Enter to pick an option; they move on by themselves.
    if (event.defaultPrevented || event.shiftKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (target.closest("button") && !target.closest("[data-entry-type]")) return;
    event.preventDefault();
    if (target === noteRef.current || target === referenceRef.current) void save();
    else focusNext(target);
  };

  const shiftDate = (days: number) => {
    const from = date ?? startDate();
    setDateText(dayjs(from).add(days, "day").format(SHOW));
  };

  const kind = kindOfRecord(book?.recordType);
  const show = (key: keyof typeof problems) => (touched ? problems[key] : null);

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ pr: 7 }}>
        {prefill?.date ? "Copy entry" : "New entry"}
        {fixedBook ? ` in ${fixedBook.name}` : ""}
        <Tooltip title={hasKeyboard ? "Close (Esc)" : "Close"}>
          <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 16, top: 12 }}>
            <Close />
          </IconButton>
        </Tooltip>
      </DialogTitle>
      <DialogContent>
        <Box component="form" noValidate autoComplete="off" onKeyDown={onKeyDown} onSubmit={(e) => (e.preventDefault(), void save())}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {saved ? (
              <Alert severity="success" sx={{ py: 0 }}>
                Saved {saved.text}
                {saved.count > 1 ? ` · ${saved.count} entries so far` : ""}. Next one:
              </Alert>
            ) : null}
            {error ? <Alert severity="error">{error}</Alert> : null}
            {fixedBook ? null : (
              <Box>
                <BookPicker
                  label="Book"
                  options={bookOptions}
                  value={book}
                  inputRef={bookRef}
                  onChange={(next, picked) => {
                    setBook(next);
                    if (next && linked?.id === next.id) setLinked(null);
                    if (picked) focus(dateRef);
                  }}
                />
                {show("book") ? (
                  <Typography variant="caption" color="error">{problems.book}</Typography>
                ) : null}
              </Box>
            )}
            <TextField
              label="Date"
              value={dateText}
              inputRef={dateRef}
              inputProps={{ inputMode: "text", "aria-describedby": "entry-date-help" }}
              onChange={(event) => setDateText(event.target.value)}
              onBlur={() => date && setDateText(dayjs(date).format(SHOW))}
              onKeyDown={(event) => {
                // + and − move a day once the date is complete; while typing, − is a separator.
                const complete = /^\d{2}-\d{2}-\d{2}$/.test(dateText) || /^[ty]$/i.test(dateText);
                const step =
                  event.key === "ArrowUp" || (complete && (event.key === "+" || event.key === "="))
                    ? 1
                    : event.key === "ArrowDown" || (complete && event.key === "-")
                      ? -1
                      : 0;
                if (step) {
                  event.preventDefault();
                  shiftDate(step);
                }
              }}
              error={!!show("date")}
              helperText={
                <span id="entry-date-help">
                  {show("date") ??
                    (date ? dayjs(date).format("ddd, D MMM YYYY") : "Type 5, 5/4 or t for today")}
                  {hasKeyboard ? " · ↑ ↓ change the day" : ""}
                </span>
              }
            />
            <Box>
              <BookPicker
                label="Linked book"
                options={linkedOptions}
                value={linked}
                inputRef={linkedRef}
                onChange={(next, picked) => {
                  setLinked(next);
                  if (picked) focus(amountRef);
                }}
              />
              {show("linked") ? (
                <Typography variant="caption" color="error">{problems.linked}</Typography>
              ) : null}
            </Box>
            <Stack direction="row" spacing={1.5} alignItems="flex-start">
              <TextField
                label="Amount"
                value={amountText}
                inputRef={amountRef}
                inputProps={{ inputMode: "decimal" }}
                onChange={(event) => setAmountText(event.target.value)}
                onKeyDown={(event) => {
                  // + and − belong to sums here, so Shift + ↑ / ↓ sets CR / DR (Shift + Space flips it).
                  if (!event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
                  const next =
                    event.key === "ArrowUp"
                      ? "CR"
                      : event.key === "ArrowDown"
                        ? "DR"
                        : event.key === " "
                          ? type === "CR"
                            ? "DR"
                            : "CR"
                          : null;
                  if (next) {
                    event.preventDefault();
                    setType(next);
                  }
                }}
                onBlur={() => amount !== null && isSum(amountText) && setAmountText(String(amount))}
                error={!!show("amount")}
                helperText={
                  show("amount") ??
                  (amount !== null && isSum(amountText) ? `= ${currency(amount).trim()}` : hasKeyboard ? "Sums work: 1250*12 · Shift + ↑ ↓: CR / DR" : "Sums work: 1250*12")
                }
                sx={{ flex: 1 }}
              />
              <Box>
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={type}
                  ref={typeRef}
                  data-entry-type
                  aria-label="Type"
                  onChange={(_, value) => value && setType(value)}
                  onKeyDown={(event) => {
                    const pick = (value: "CR" | "DR") => {
                      setType(value);
                      typeRef.current?.querySelector<HTMLElement>(`[value=${value}]`)?.focus();
                    };
                    const next = typeFromKey(event.key);
                    if (next) {
                      event.preventDefault();
                      pick(next);
                    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === " ") {
                      event.preventDefault();
                      pick(type === "CR" ? "DR" : "CR");
                    }
                  }}
                  sx={{ height: 56 }}
                >
                  <ToggleButton value="DR" sx={{ px: 2, fontWeight: 800 }}>
                    DR
                  </ToggleButton>
                  <ToggleButton value="CR" sx={{ px: 2, fontWeight: 800 }}>
                    CR
                  </ToggleButton>
                </ToggleButtonGroup>
                <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5, ml: 0.25 }}>
                  + / − or D / C
                </Typography>
              </Box>
            </Stack>
            {book ? (
              <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
                {book.name} {type === "CR" ? "goes up" : "goes down"} ({drCr(type === "CR" ? 1 : -1, kind)} in it)
                {linked ? ` · ${linked.name} on the other side` : ""}
              </Typography>
            ) : null}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <Autocomplete
                freeSolo
                options={pastNotes}
                inputValue={particular}
                onInputChange={(_, value) => setParticular(value)}
                filterOptions={(options, state) =>
                  options.filter((option) =>
                    option.toLowerCase().includes(state.inputValue.trim().toLowerCase())
                  )
                }
                sx={{ flex: 2 }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Narration (optional)"
                    inputRef={noteRef}
                    helperText={hasKeyboard && pastNotes.length ? "↓ for narrations used before" : undefined}
                  />
                )}
              />
              <TextField
                label="Cheque / UPI ref"
                value={reference}
                inputRef={referenceRef}
                onChange={(event) => setReference(event.target.value)}
                inputProps={{ maxLength: 40 }}
                sx={{ flex: 1 }}
              />
            </Stack>
            <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={keepOpen}
                    onChange={(event) => {
                      setKeepOpen(event.target.checked);
                      try {
                        localStorage.setItem(KEEP_OPEN_KEY, event.target.checked ? "1" : "0");
                      } catch {}
                    }}
                  />
                }
                label={<Typography variant="body2">Next entry after saving</Typography>}
                sx={{ mr: "auto" }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
                <KeyboardOnly>Enter: next box · Ctrl + Enter: save</KeyboardOnly>
              </Typography>
              <Button
                type="submit"
                variant="contained"
                disabled={busy}
                startIcon={busy ? <CircularProgress color="inherit" size={16} /> : undefined}
              >
                Save entry
              </Button>
            </Stack>
          </Stack>
        </Box>
      </DialogContent>
    </Dialog>
  );
}

/** Entry form for one book, opened by whatever `children` renders. */
export const CreateVoucherModal: React.FC<{
  book: Book;
  prefill?: EntryPrefill;
  children: (open: () => void) => React.ReactNode;
}> = ({ book, prefill, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      {children(() => setOpen(true))}
      {open ? <EntryDialog fixedBook={book} prefill={prefill} onClose={() => setOpen(false)} /> : null}
    </>
  );
};

export const TransactionModal = memo(CreateVoucherModal);
