"use client";

import { AttachmentThumbs } from "@/core/bills/AttachmentPicker";
import { PictureNote } from "@/core/bills/PictureNote";
import { KeyboardOnly, useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { currency } from "@/schema-utils";
import { Alert, Autocomplete, Button, Checkbox, CircularProgress, DialogActions, DialogContent, FormControlLabel, TextField } from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import React, { useEffect, useRef, useState } from "react";
import { isSum } from "../keyboardEntry";
import { BookPicker } from "./BookPicker";
import { EntryAmount } from "./EntryAmount";
import { DateRow } from "./EntryDate";
import { EntryHead, type EntryHeadProps } from "./EntryHead";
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
 * Made for the keyboard: Enter goes to the next box and Shift + Enter back, F2 to
 * the date and Enter from there back again. Ctrl + Enter saves from anywhere, and
 * with "Next entry" ticked the form stays open.
 */
export function WideEntryForm({ form, head }: { form: EntryForm; head: EntryHeadProps }) {
  const { book, linked, lines, twin, amount, amountText, pastNotes, busy, problem, editing } = form;
  const [keepOpen, setKeepOpen] = useState(readKeepOpen);
  const hasKeyboard = useHasKeyboard();

  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const bookRef = useRef<HTMLInputElement>(null);
  const typeRef = useRef<HTMLButtonElement>(null);
  const linkedRef = useRef<HTMLInputElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const twinRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);
  const referenceRef = useRef<HTMLInputElement>(null);
  const order: React.RefObject<HTMLElement>[] = [amountRef, dateRef, bookRef, typeRef, lines ? linesRef : linkedRef, twinRef, noteRef, referenceRef];
  /** The box in which F2 was pressed. */
  const dateFrom = useRef<HTMLElement | null>(null);

  /** The lines of a split have several boxes, and so has the other company. */
  const boxesIn = ({ current }: React.RefObject<HTMLElement>): HTMLElement[] =>
    current instanceof HTMLDivElement ? Array.from(current.querySelectorAll("input")) : current ? [current] : [];
  const goTo = (box: HTMLElement | null | undefined) => {
    box?.focus();
    if (box instanceof HTMLInputElement && box.type !== "date") box.select();
  };
  const focus = (ref: React.RefObject<HTMLElement> | undefined) => goTo(ref && boxesIn(ref)[0]);
  const step = (from: EventTarget | null, by: 1 | -1) => {
    const boxes = order.flatMap(boxesIn);
    const at = boxes.findIndex((box) => box === from || box.contains(from as Node));
    if (at < 0) return;
    const ahead = by > 0 ? boxes.slice(at + 1) : boxes.slice(0, at).reverse();
    // Mostly the book is known already, and those of the other company.
    const known = (box: HTMLElement) => (box === bookRef.current ? !!book : !!twinRef.current?.contains(box) && !!(box as HTMLInputElement).value);
    goTo(ahead.find((box) => !known(box)));
  };
  const focusNext = (from: EventTarget | null) => {
    if (from !== dateRef.current) return step(from, 1);
    // It says itself what is wrong with it.
    if (!form.date) return;
    const back = dateFrom.current;
    if (back?.isConnected) goTo(back);
    else step(from, 1);
  };

  const missing = useNewBook();
  const calculator = useAmountCalculator(form, () => setTimeout(() => focus(amountRef), 60));
  const { pair, lift } = useCoin(form);

  useEffect(() => {
    const timer = setTimeout(() => focus(amountRef), 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Split, or one book more: on to the first empty box of the new lines.
  const count = lines?.length ?? 0;
  const counted = useRef(count);
  useEffect(() => {
    const before = counted.current;
    counted.current = count;
    if (count > before) goTo(boxesIn(linesRef).slice(before * 2).find((box) => box instanceof HTMLInputElement && !box.value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  const submit = async () => {
    if (form.firstProblem) focus({ book: bookRef, date: dateRef, linked: lines ? linesRef : linkedRef, amount: amountRef, twin: twinRef }[form.firstProblem]);
    const fly = keepOpen && !form.firstProblem ? lift(currency(amount!).trim()) : null;
    if (!(await form.save(keepOpen)) || !keepOpen) return;
    fly?.();
    setTimeout(() => focus(amountRef), 30);
  };
  const save = useRef(submit);
  save.current = submit;

  // Before the book lists, which take every Enter for a pick.
  const onKeyDownCapture = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || !event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    step(event.target, -1);
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "F2" && event.target !== dateRef.current) {
      event.preventDefault();
      focus(dateRef);
      dateFrom.current = event.target as HTMLElement;
      return;
    }
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      // The same key may just have picked a book from its list.
      setTimeout(() => save.current());
      return;
    }
    // The book lists use Enter to pick an option; they move on by themselves.
    if (event.defaultPrevented || event.altKey) return;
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
          if (picked) focusNext(linkedRef.current);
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
        onChange={(next, picked) => {
          if (next) set(next.id);
          if (picked) focusNext(document.activeElement);
        }}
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
        onKeyDownCapture={onKeyDownCapture}
        onKeyDown={onKeyDown}
        onPaste={(event: React.ClipboardEvent) => {
          const pasted = Array.from(event.clipboardData.files);
          if (!pasted.length || editing || busy) return;
          event.preventDefault();
          form.addFiles(pasted);
        }}
        onSubmit={(e: React.FormEvent) => (e.preventDefault(), void submit())}
      >
        <EntryHead {...head} />
        <DialogContent sx={{ flex: "1 1 auto", display: "flex", flexDirection: "column", gap: "10px", pb: 1, "& > *": { flexShrink: 0 } }}>
          {form.error ? <Alert severity="error">{form.error}</Alert> : null}
          <PictureNote reading={form.reading} picture={form.picture} onClear={form.clearPicture} />
          <EntryAmount
            form={form}
            inputRef={amountRef}
            inputMode="decimal"
            hint={hasKeyboard ? "C or D: CR / DR · Sums work: 1250*12" : "Sums work: 1250*12"}
            onBlur={() => amount !== null && isSum(amountText) && form.setAmountText(String(amount))}
            end={calculator.button()}
          />
          <DateRow form={form} inputRef={dateRef} onLeave={() => (dateFrom.current = null)} />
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
                Enter: next · Shift + Enter: back · Ctrl + Enter: save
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
