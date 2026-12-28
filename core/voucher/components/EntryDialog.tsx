"use client";

import { AttachmentPicker } from "@/core/bills/AttachmentPicker";
import { KeyboardOnly, useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { currency } from "@/schema-utils";
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  CircularProgress,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  useMediaQuery,
} from "@mui/material";
import { Box, CloseButton, Dialog, Stack, Typography } from "@/components/ui";
import dayjs from "dayjs";
import React, { useEffect, useRef, useState } from "react";
import { drCr, kindOfRecord } from "../../utils/drcr";
import { isSum, typeFromKey } from "../keyboardEntry";
import { EntryAttachments } from "./EntryAttachments";
import { PhoneEntryForm } from "./PhoneEntryForm";
import { EntryBook, EntryForm, EntryFormProps, SHOW_DATE, useEntryForm } from "./useEntryForm";

const KEEP_OPEN_KEY = "rng-books:entry-next";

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
}: {
  label: string;
  options: EntryBook[];
  value: EntryBook | null;
  onChange: (book: EntryBook | null, picked: boolean) => void;
  inputRef: React.Ref<HTMLInputElement>;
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
      renderInput={(params) => <TextField {...params} label={label} inputRef={inputRef} />}
    />
  );
}

/**
 * Made for the keyboard: Enter goes to the next box, Ctrl + Enter saves from
 * anywhere, and with "Next entry" ticked the form stays open.
 */
function WideEntryForm({ form }: { form: EntryForm }) {
  const { book, linked, date, dateText, amount, amountText, type, setType, pastNotes, busy, problem, editing } = form;
  const [keepOpen, setKeepOpen] = useState(readKeepOpen);
  const hasKeyboard = useHasKeyboard();

  const bookRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const linkedRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const typeRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const referenceRef = useRef<HTMLInputElement>(null);
  const order: React.RefObject<HTMLElement>[] = [bookRef, dateRef, linkedRef, amountRef, typeRef, noteRef, referenceRef];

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
    const at = order.findIndex((ref) => ref.current === from || (ref.current?.contains(from as Node) ?? false));
    if (at >= 0 && at < order.length - 1) focus(order[at + 1]);
  };

  useEffect(() => {
    // Start where the typing is needed: the book when it is not known, else the date.
    const timer = setTimeout(() => focus(!book ? bookRef : dateRef), 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async () => {
    if (form.firstProblem) focus({ book: bookRef, date: dateRef, linked: linkedRef, amount: amountRef }[form.firstProblem]);
    if ((await form.save(keepOpen)) && keepOpen) setTimeout(() => focus(linkedRef), 30);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      void submit();
      return;
    }
    // The book lists use Enter to pick an option; they move on by themselves.
    if (event.defaultPrevented || event.shiftKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (target.closest("button") && !target.closest("[data-entry-type]")) return;
    event.preventDefault();
    if (target === noteRef.current || target === referenceRef.current) void submit();
    else focusNext(target);
  };

  return (
    <DialogContent>
      <Box component="form" noValidate autoComplete="off" onKeyDown={onKeyDown} onSubmit={(e) => (e.preventDefault(), void submit())}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {form.saved ? (
            <Alert severity="success" sx={{ py: 0 }}>
              Saved {form.saved.text}
              {form.saved.count > 1 ? ` · ${form.saved.count} entries so far` : ""}. Next one:
            </Alert>
          ) : null}
          {form.error ? <Alert severity="error">{form.error}</Alert> : null}
          <Box>
            <BookPicker
              label="Book"
              options={form.books.filter((option) => !option.locked)}
              value={book}
              inputRef={bookRef}
              onChange={(next, picked) => {
                form.setBook(next);
                if (picked) focus(dateRef);
              }}
            />
            {problem("book") ? <Typography variant="caption" color="error">{problem("book")}</Typography> : null}
          </Box>
          <TextField
            label="Date"
            value={dateText}
            inputRef={dateRef}
            inputProps={{ inputMode: "text", "aria-describedby": "entry-date-help" }}
            onChange={(event) => form.setDateText(event.target.value)}
            onBlur={() => date && form.setDate(date)}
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
                form.shiftDate(step);
              }
            }}
            error={!!problem("date")}
            helperText={
              <span id="entry-date-help">
                {problem("date") ?? (date ? dayjs(date).format("ddd, D MMM YYYY") : "Type 5, 5/4 or t for today")}
                {hasKeyboard ? " · ↑ ↓ change the day" : ""}
              </span>
            }
          />
          <Box>
            <BookPicker
              label="Linked book"
              options={form.books.filter((option) => option.id !== book?.id)}
              value={linked}
              inputRef={linkedRef}
              onChange={(next, picked) => {
                form.setLinked(next);
                if (picked) focus(amountRef);
              }}
            />
            {problem("linked") ? <Typography variant="caption" color="error">{problem("linked")}</Typography> : null}
          </Box>
          <Stack direction="row" spacing={1.5} alignItems="flex-start">
            <TextField
              label="Amount"
              value={amountText}
              inputRef={amountRef}
              inputProps={{ inputMode: "decimal" }}
              onChange={(event) => form.setAmountText(event.target.value)}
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
              onBlur={() => amount !== null && isSum(amountText) && form.setAmountText(String(amount))}
              error={!!problem("amount")}
              helperText={
                problem("amount") ??
                (amount !== null && isSum(amountText)
                  ? `= ${currency(amount).trim()}`
                  : hasKeyboard
                    ? "Sums work: 1250*12 · Shift + ↑ ↓: CR / DR"
                    : "Sums work: 1250*12")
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
                sx={{ height: 48 }}
              >
                <ToggleButton value="DR" sx={{ px: 2 }}>
                  DR
                </ToggleButton>
                <ToggleButton value="CR" sx={{ px: 2 }}>
                  CR
                </ToggleButton>
              </ToggleButtonGroup>
              <KeyboardOnly>
                <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5, ml: 0.25 }}>
                  + / − or D / C
                </Typography>
              </KeyboardOnly>
            </Box>
          </Stack>
          {book ? (
            <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
              {book.name} {type === "CR" ? "goes up" : "goes down"} ({drCr(type === "CR" ? 1 : -1, kindOfRecord(book.recordType))} in it)
              {linked ? ` · ${linked.name} on the other side` : ""}
            </Typography>
          ) : null}
          <Stack direction="row" spacing={1.5}>
            <Autocomplete
              freeSolo
              options={pastNotes}
              inputValue={form.particular}
              onInputChange={(_, value) => form.setParticular(value)}
              filterOptions={(options, state) =>
                options.filter((option) => option.toLowerCase().includes(state.inputValue.trim().toLowerCase()))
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
              value={form.reference}
              inputRef={referenceRef}
              onChange={(event) => form.setReference(event.target.value)}
              inputProps={{ maxLength: 40 }}
              sx={{ flex: 1 }}
            />
          </Stack>
          {editing ? (
            <Box>
              <EntryAttachments entry={editing} />
            </Box>
          ) : (
            <AttachmentPicker files={form.files} onAdd={form.addFiles} onRemove={form.removeFile} disabled={busy} />
          )}
          <Stack direction="row" alignItems="center" justifyContent="flex-end" flexWrap="wrap" gap={1}>
            {editing ? null : (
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
            )}
            <KeyboardOnly>
              <Typography variant="caption" color="text.secondary">
                Enter: next box · Ctrl + Enter: save
              </Typography>
            </KeyboardOnly>
            <Button
              type="submit"
              variant="contained"
              disabled={busy}
              startIcon={busy ? <CircularProgress color="inherit" size={16} /> : undefined}
            >
              {busy && form.files.length ? "Sending attachment…" : "Save entry"}
            </Button>
          </Stack>
        </Stack>
      </Box>
    </DialogContent>
  );
}

/** New entry, a copy of one, or (with `editing`) an entry to change. */
export function EntryDialog(props: EntryFormProps) {
  const form = useEntryForm(props);
  const phone = useMediaQuery("(max-width:599.95px)", { noSsr: true });
  const hasKeyboard = useHasKeyboard();
  const { onClose, editing, prefill } = props;
  const [leaving, setLeaving] = useState(false);
  return (
    <>
      <Dialog
        open
        onClose={(_, reason) => {
          // A tap beside the form must not throw away what was typed.
          if (form.busy || (reason === "backdropClick" && form.changed)) return;
          // On a phone this is the Back button, which is pressed before one thinks.
          if (form.changed && window.matchMedia("(pointer: coarse)").matches) return setLeaving(true);
          onClose();
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {editing ? "Edit entry" : prefill?.date && !prefill.files ? "Copy entry" : "New entry"}
          {/* From another app: no page behind it said whose books these are. */}
          {prefill?.files ? (
            <Typography noWrap sx={{ fontSize: 13, color: "text.secondary" }}>
              {form.fy.company?.name} · FY {form.fy.name}
            </Typography>
          ) : null}
          <CloseButton tip={hasKeyboard ? "Close (Esc)" : ""} onClick={onClose} />
        </DialogTitle>
        {phone ? <PhoneEntryForm form={form} /> : <WideEntryForm form={form} />}
      </Dialog>
      {leaving ? (
        <Dialog open onClose={() => setLeaving(false)} fullWidth maxWidth="xs">
          <DialogTitle>Close without saving?</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary">
              What you typed is lost then.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button color="error" onClick={onClose}>Close</Button>
            <Button variant="contained" autoFocus onClick={() => setLeaving(false)}>Keep typing</Button>
          </DialogActions>
        </Dialog>
      ) : null}
    </>
  );
}
