"use client";

import { AttachmentThumbs } from "@/core/bills/AttachmentPicker";
import { PictureNote } from "@/core/bills/PictureNote";
import { KeyboardOnly, useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { currency } from "@/schema-utils";
import { Alert, Autocomplete, Button, Checkbox, CircularProgress, DialogActions, DialogContent, FormControlLabel, TextField, useMediaQuery } from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import React, { useEffect, useRef, useState } from "react";
import { isSum } from "../keyboardEntry";
import { BookPicker } from "./BookPicker";
import { EntryAmount } from "./EntryAmount";
import { EntryDate, EntryHead, type EntryHeadProps } from "./EntryHead";
import { EntryTiles, type Side, useCoin } from "./EntryTiles";
import { EntryTools } from "./EntryTools";
import { LastEntries } from "./LastEntries";
import { useNewBook } from "./NewBook";
import { SplitLines } from "./SplitLines";
import { Suggestions } from "./Suggestions";
import { TwinBooks, TwinNote } from "./TwinBooks";
import { useAmountCalculator } from "./useAmountCalculator";
import type { EntryForm } from "./useEntryForm";

const KEEP_OPEN_KEY = "rng-books:entry-next";

const readKeepOpen = () => {
  try {
    return localStorage.getItem(KEEP_OPEN_KEY) !== "0";
  } catch {
    return true;
  }
};

/**
 * Made for the keyboard: Enter goes to the next box, Ctrl + Enter saves from
 * anywhere, and with "Next entry" ticked the form stays open.
 */
export function WideEntryForm({ form, head }: { form: EntryForm; head: EntryHeadProps }) {
  const { book, linked, lines, twin, amount, amountText, type, setType, pastNotes, busy, problem, editing } = form;
  const [keepOpen, setKeepOpen] = useState(readKeepOpen);
  const hasKeyboard = useHasKeyboard();
  const touch = useMediaQuery("(pointer: coarse)", { noSsr: true });

  const dateRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const bookRef = useRef<HTMLInputElement>(null);
  const typeRef = useRef<HTMLButtonElement>(null);
  const linkedRef = useRef<HTMLInputElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const twinRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const referenceRef = useRef<HTMLInputElement>(null);
  const order: React.RefObject<HTMLElement>[] = [dateRef, amountRef, bookRef, typeRef, lines ? linesRef : linkedRef, noteRef, referenceRef];

  const focus = (ref: React.RefObject<HTMLElement> | undefined) => {
    const element = ref?.current;
    // The lines of a split: their first box.
    const target = element instanceof HTMLDivElement ? element.querySelector("input") : element;
    target?.focus();
    if (target instanceof HTMLInputElement && target.type !== "date") target.select();
  };
  const focusNext = (from: EventTarget | null) => {
    // Inside the lines it goes from box to box first.
    const boxes = Array.from(linesRef.current?.querySelectorAll("input") ?? []);
    const next = boxes[boxes.indexOf(from as HTMLInputElement) + 1];
    if (next && boxes.includes(from as HTMLInputElement)) {
      next.focus();
      return next.select();
    }
    const at = order.findIndex((ref) => ref.current === from || (ref.current?.contains(from as Node) ?? false));
    // Mostly the book is known already.
    if (at >= 0) focus(order.slice(at + 1).find((ref) => ref !== bookRef || !book));
  };

  const missing = useNewBook();
  const calculator = useAmountCalculator(form, () => setTimeout(() => focus(amountRef), 60));
  const { pair, lift } = useCoin(form);

  useEffect(() => {
    const timer = setTimeout(() => focus(amountRef), 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async () => {
    if (form.firstProblem) focus({ book: bookRef, date: dateRef, linked: lines ? linesRef : linkedRef, amount: amountRef, twin: twinRef }[form.firstProblem]);
    const fly = keepOpen && !form.firstProblem ? lift(currency(amount!).trim()) : null;
    if (!(await form.save(keepOpen)) || !keepOpen) return;
    fly?.();
    setTimeout(() => focus(amountRef), 30);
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

  const picker = (side: Side) =>
    side === "book" ? (
      <BookPicker
        tile
        label="Book"
        options={form.books.filter((option) => !option.locked)}
        value={book}
        inputRef={bookRef}
        onChange={(next, picked) => {
          form.setBook(next);
          if (picked) focus(typeRef);
        }}
        onMake={(kind, name) => missing.ask({ kind, name, onCreated: (made) => (form.setBook(made), focus(typeRef)) })}
      />
    ) : (
      <BookPicker
        tile
        label="Linked book"
        options={form.books.filter((option) => option.id !== book?.id && !option.locked)}
        value={linked}
        inputRef={linkedRef}
        onChange={(next, picked) => {
          form.setLinked(next);
          if (picked) focus(noteRef);
        }}
        onMake={(kind, name) => missing.ask({ kind, name, onCreated: (made) => (form.setLinked(made), focus(noteRef)) })}
      />
    );

  const pickerThere = (side: Side) => {
    const set = side === "book" ? twin!.setBook : twin!.setLinked;
    return (
      <BookPicker
        tile
        label={side === "book" ? "Book there" : "Linked book there"}
        options={twin!.books.filter((option) => !option.locked && option.id !== (side === "book" ? twin!.linked : twin!.book)?.id)}
        value={twin![side]}
        onChange={(next) => next && set(next.id)}
        onMake={(kind, name) =>
          missing.ask({
            kind,
            name,
            yearId: twin!.yearId,
            onCreated: (made) => {
              set(made.id);
              if (side === "linked") focus(noteRef);
              else twinRef.current?.querySelectorAll("input")[1]?.focus();
            },
          })
        }
      />
    );
  };

  return (
    <>
      {/* Not a box of its own: the title, what is in the middle and the foot stay parts of the drawer. */}
      <Box
        component="form"
        noValidate
        autoComplete="off"
        sx={{ display: "contents" }}
        onKeyDown={onKeyDown}
        onPaste={(event: React.ClipboardEvent) => {
          const pasted = Array.from(event.clipboardData.files);
          if (!pasted.length || editing || busy) return;
          event.preventDefault();
          form.addFiles(pasted);
        }}
        onSubmit={(e: React.FormEvent) => (e.preventDefault(), void submit())}
      >
        <EntryHead {...head}>
          <EntryDate form={form} inputRef={dateRef} typed={!touch} />
        </EntryHead>
        <DialogContent sx={{ flex: "1 1 auto", display: "flex", flexDirection: "column", gap: "10px", pb: 1, "& > *": { flexShrink: 0 } }}>
          {form.error ? <Alert severity="error">{form.error}</Alert> : null}
          <PictureNote reading={form.reading} picture={form.picture} onClear={form.clearPicture} />
          <EntryAmount
            form={form}
            inputRef={amountRef}
            inputMode="decimal"
            hint={hasKeyboard ? "Sums work: 1250*12 · Shift + ↑ ↓: CR / DR" : "Sums work: 1250*12"}
            onKeyDown={(event) => {
              // + and − belong to sums here, so Shift + ↑ / ↓ sets CR / DR (Shift + Space flips it).
              if (!event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
              const next = event.key === "ArrowUp" ? "CR" : event.key === "ArrowDown" ? "DR" : event.key === " " ? (type === "CR" ? "DR" : "CR") : null;
              if (!next) return;
              event.preventDefault();
              setType(next);
            }}
            onBlur={() => amount !== null && isSum(amountText) && form.setAmountText(String(amount))}
            end={calculator.button()}
          />
          <EntryTiles form={form} pairRef={pair} arrowRef={typeRef} picker={picker} />
          {lines ? (
            <Box ref={linesRef}>
              <SplitLines
                form={form}
                told
                problem={problem("linked")}
                picker={(line) => (
                  <BookPicker
                    bare
                    label={line.less ? "Pick what is taken off" : "Pick a book"}
                    options={form.books.filter((option) => option.id !== book?.id && !option.locked)}
                    value={line.book}
                    onChange={(next, picked) => {
                      form.setLine(line.key, { bookId: next?.id ?? null });
                      if (picked) focusNext(document.activeElement);
                    }}
                    onMake={(kind, name) =>
                      missing.ask({ kind, name, onCreated: (made) => (form.setLine(line.key, { bookId: made.id }), focusNext(document.activeElement)) })
                    }
                  />
                )}
              />
            </Box>
          ) : null}
          <Suggestions form={form} wrap />
          {twin?.on ? (
            <Box ref={twinRef}>
              <TwinBooks twin={twin} tried={form.tried} picker={pickerThere} />
            </Box>
          ) : twin ? (
            <TwinNote twin={twin} />
          ) : null}
          <Stack direction="row" gap="8px">
            <Autocomplete
              freeSolo
              options={pastNotes}
              inputValue={form.particular}
              onInputChange={(_, value) => form.setParticular(value)}
              filterOptions={(options, state) => options.filter((option) => option.toLowerCase().includes(state.inputValue.trim().toLowerCase()))}
              sx={{ flex: 2 }}
              renderInput={(params) => <TextField {...params} placeholder="Narration" inputRef={noteRef} inputProps={{ ...params.inputProps, "aria-label": "Narration" }} />}
            />
            <TextField
              placeholder="Cheque / UPI ref"
              value={form.reference}
              inputRef={referenceRef}
              onChange={(event) => form.setReference(event.target.value)}
              inputProps={{ maxLength: 40, "aria-label": "Cheque / UPI ref" }}
              sx={{ flex: 1 }}
            />
          </Stack>
          <AttachmentThumbs files={form.files} onRemove={form.removeFile} />
          <EntryTools form={form} />
          <LastEntries form={form} />
        </DialogContent>
        <DialogActions sx={{ gap: 1.5, flexShrink: 0 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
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
                    sx={{ py: 0.25 }}
                  />
                }
                label={<Typography variant="body2">Next entry after saving</Typography>}
              />
            )}
            <KeyboardOnly>
              <Typography variant="caption" color="text.secondary" component="div">
                Enter: next box · Ctrl + Enter: save
              </Typography>
            </KeyboardOnly>
          </Box>
          <Button
            type="submit"
            variant="contained"
            aria-label="Save entry"
            disabled={busy}
            startIcon={busy ? <CircularProgress color="inherit" size={16} /> : undefined}
            sx={{ minWidth: 170, minHeight: 50, borderRadius: "16px", fontSize: 18, fontWeight: 700, fontStretch: "90%", whiteSpace: "nowrap" }}
          >
            {busy && form.files.length ? "Sending attachment…" : amount ? `Save ${currency(amount).trim().replace(/\.00$/, "")}` : "Save entry"}
          </Button>
        </DialogActions>
      </Box>
      {/* Not inside the form: Enter in these must not save the entry. */}
      {calculator.window}
      {missing.window}
    </>
  );
}
