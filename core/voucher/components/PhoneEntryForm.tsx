"use client";

import { AttachmentThumbs } from "@/core/bills/AttachmentPicker";
import { PictureNote } from "@/core/bills/PictureNote";
import { useHasMouse } from "@/core/keyboard/hasKeyboard";
import { currency } from "@/schema-utils";
import { Alert, Button, CircularProgress, DialogActions, DialogContent, InputBase } from "@mui/material";
import { Stack } from "@/components/ui";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { YearProvider } from "@/core/year/context";
import { BookSheet } from "./BookSheet";
import { EntryAmount } from "./EntryAmount";
import { EntryDate, wordBox } from "./EntryDate";
import { EntryHead, type EntryHeadProps } from "./EntryHead";
import { EntryTiles, type Side, useCoin } from "./EntryTiles";
import { EntryTools } from "./EntryTools";
import { Keypad } from "./Keypad";
import { LineBook, SplitLines } from "./SplitLines";
import { Suggestions } from "./Suggestions";
import { TwinBooks, TwinNote } from "./TwinBooks";
import { useAmountCalculator } from "./useAmountCalculator";
import type { EntryForm } from "./useEntryForm";

/**
 * An entry on a phone: the amount on large keys, the two books as tiles, and
 * Save. Most entries are an amount, one tap on a usual book, and that. A small
 * window on a computer has it too: there Enter goes on from box to box.
 */
export function PhoneEntryForm({ form, head }: { form: EntryForm; head: EntryHeadProps }) {
  const { book, linked, lines, twin, amount, problem, busy, editing } = form;
  /** The book, the linked one, or that of a line, by its key. */
  const [picking, setPicking] = useState<string | null>(null);
  /** The same two in the other company. */
  const [pickingThere, setPickingThere] = useState<Side | null>(null);
  /** The box for a reference was asked for. */
  const [withReference, setWithReference] = useState(false);
  const pickingLine = lines?.find((line) => line.key === picking);
  const amountRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const hasKeys = useHasMouse();
  const calculator = useAmountCalculator(form);
  const { pair, lift } = useCoin(form);
  const sending = busy && form.files.length > 0;
  const price = amount ? currency(amount).trim().replace(/\.00$/, "") : "";

  // Attached at the foot of the form, it filled in the boxes at the top.
  const filled = !!form.picture;
  useEffect(() => {
    if (filled) content.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [filled]);

  const save = async (another: boolean) => {
    if (form.firstProblem) content.current?.scrollTo({ top: 0, behavior: "smooth" });
    const fly = another && !form.firstProblem ? lift(price) : null;
    if (!(await form.save(another)) || !another) return;
    fly?.();
    setWithReference(false);
    content.current?.scrollTo({ top: 0 });
    amountRef.current?.focus({ preventScroll: true });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const box = event.target as HTMLElement;
    if (event.key !== "Enter" || event.nativeEvent.isComposing || !(box instanceof HTMLInputElement)) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) return void save(false);
    if (box === amountRef.current && !linked && !lines) return setPicking("linked");
    // The phone's own keyboard: Enter puts it away.
    if (!hasKeys) return box.blur();
    const boxes = Array.from(content.current?.querySelectorAll<HTMLInputElement>("input:not([type=file])") ?? []);
    const next = boxes[boxes.indexOf(box) + 1];
    if (next) next.focus();
    else void save(false);
  };

  return (
    <>
      <EntryHead {...head} />
      <DialogContent ref={content} onKeyDown={onKeyDown} sx={{ pt: "0 !important", pb: 1, ...(sending ? { opacity: 0.5, pointerEvents: "none" } : null) }}>
        <Stack gap="8px">
          {form.filesFirst ? <AttachmentThumbs files={form.files} onRemove={form.removeFile} /> : null}
          <PictureNote reading={form.reading} picture={form.picture} onClear={form.clearPicture} />
          <EntryAmount
            form={form}
            inputRef={amountRef}
            data-keypad
            inputMode="none"
            enterKeyHint="next"
            end={calculator.button({ width: 44, height: 44, mr: -0.75 })}
          />
          <EntryTiles form={form} pairRef={pair} onPick={setPicking} />
          {lines ? <SplitLines form={form} keypad told problem={problem("linked")} picker={(line) => <LineBook line={line} onOpen={() => setPicking(line.key)} />} /> : null}
          <Suggestions form={form} />
          {twin?.on ? <TwinBooks twin={twin} tried={form.tried} onPick={setPickingThere} /> : twin ? <TwinNote twin={twin} /> : null}
          <Stack direction="row" flexWrap="wrap" gap="6px">
            <EntryDate form={form} inputRef={dateRef} />
            <InputBase
              value={form.particular}
              onChange={(event) => form.setParticular(event.target.value)}
              placeholder="Narration"
              inputProps={{ "aria-label": "Narration", enterKeyHint: "done", autoComplete: "off" }}
              sx={{ ...wordBox, flex: "1 1 150px" }}
            />
            {withReference || form.reference ? (
              <InputBase
                autoFocus={withReference}
                value={form.reference}
                onChange={(event) => form.setReference(event.target.value)}
                placeholder="Cheque / UPI reference no."
                inputProps={{ "aria-label": "Cheque / UPI", maxLength: 40, enterKeyHint: "done", autoComplete: "off" }}
                sx={{ ...wordBox, flex: "1 0 100%" }}
              />
            ) : null}
          </Stack>
          {form.filesFirst ? null : <AttachmentThumbs files={form.files} onRemove={form.removeFile} />}
          <EntryTools stacked form={form} onReference={withReference || form.reference ? undefined : () => setWithReference(true)} />
        </Stack>
      </DialogContent>

      <DialogActions sx={{ flexDirection: "column", flexWrap: "nowrap", alignItems: "stretch", pt: "6px !important", flexShrink: 0 }}>
        {form.error ? <Alert severity="error" sx={{ py: 0 }}>{form.error}</Alert> : null}
        <Keypad box={amountRef} />
        <Stack direction="row" gap="6px" sx={{ height: 54, "& > button": { height: "100%", px: 1, borderRadius: "18px" } }}>
          {editing ? null : (
            <Button variant="outlined" aria-label="Save and add next" disabled={busy} onClick={() => void save(true)} sx={{ flex: "1 1 0", fontSize: 16, lineHeight: 1.15 }}>
              Save and next
            </Button>
          )}
          <Button
            variant="contained"
            aria-label="Save entry"
            disabled={busy}
            onClick={() => void save(false)}
            startIcon={sending ? <CircularProgress color="inherit" size={16} /> : undefined}
            sx={{ flex: "1.7 1 0", fontSize: price.length > 13 ? 17 : 20, fontWeight: 700, fontStretch: "90%", whiteSpace: "nowrap" }}
          >
            {sending ? "Sending…" : `Save ${price}`}
          </Button>
        </Stack>
      </DialogActions>

      {calculator.window}
      {picking ? (
        <BookSheet
          title={picking === "book" ? "Book" : pickingLine?.less ? "Taken off for" : pickingLine ? "Part of the payment for" : "Linked book"}
          books={form.books.filter((row) => !row.locked && (picking === "book" || row.id !== book?.id))}
          usual={picking === "book" ? undefined : form.usual}
          usualLabel={`Often used with ${book?.name}`}
          chosenId={(picking === "book" ? book : pickingLine ? pickingLine.book : linked)?.id}
          onPick={(row) => {
            if (picking === "book") form.setBook(row);
            else if (pickingLine) form.setLine(pickingLine.key, { bookId: row.id });
            else form.setLinked(row);
            setPicking(null);
            // Once the list has given the cursor back.
            if (hasKeys && picking === "linked") setTimeout(() => dateRef.current?.focus(), 60);
          }}
          onClose={() => setPicking(null)}
        />
      ) : null}
      {pickingThere && twin?.yearId ? (
        // A book made here is made in the other company.
        <YearProvider fyId={twin.yearId}>
          <BookSheet
            title={`${pickingThere === "book" ? "Book" : "Linked book"} in ${twin.company?.name}`}
            books={twin.books.filter((row) => !row.locked && row.id !== (pickingThere === "book" ? twin.linked : twin.book)?.id)}
            chosenId={twin[pickingThere]?.id}
            onPick={(row) => {
              (pickingThere === "book" ? twin.setBook : twin.setLinked)(row.id);
              setPickingThere(null);
            }}
            onClose={() => setPickingThere(null)}
          />
        </YearProvider>
      ) : null}
    </>
  );
}
