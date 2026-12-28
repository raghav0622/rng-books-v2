"use client";

import { AttachmentPicker, AttachmentThumbs } from "@/core/bills/AttachmentPicker";
import { PictureNote } from "@/core/bills/PictureNote";
import { currency } from "@/schema-utils";
import { ChevronLeft, ChevronRight } from "@mui/icons-material";
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  DialogActions,
  DialogContent,
  InputBase,
} from "@mui/material";
import { Box, ButtonBase, IconButton, Stack, Typography } from "@/components/ui";
import { tokens, typeBox } from "@/core/theme/theme";
import dayjs from "dayjs";
import { ReactNode, useEffect, useRef, useState } from "react";
import { YearProvider } from "@/core/year/context";
import { BookSheet } from "./BookSheet";
import { EntryAttachments } from "./EntryAttachments";
import { LineBook, SplitButton, SplitLines } from "./SplitLines";
import { TwinBooks, TwinButton, TwinNote } from "./TwinBooks";
import { useAmountCalculator } from "./useAmountCalculator";
import type { EntryForm } from "./useEntryForm";

const LABEL = { width: 104, flexShrink: 0, fontSize: 14, color: "text.secondary" };
const CARD = {
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
  overflow: "hidden",
  "&& > * + *": { borderTop: "1px solid #ECE9E3" },
};

/** "Today" and "24 Dec 2026", or "1 Apr 2026" and "Wed": side by side, one under the other on a small phone. */
function DayName({ date }: { date: Date }) {
  const day = dayjs(date);
  const away = dayjs().startOf("day").diff(day.startOf("day"), "day");
  const full = day.format("D MMM YYYY");
  const near = away === 0 ? "Today" : away === 1 ? "Yesterday" : null;
  return (
    <Stack direction="row" flexWrap="wrap" alignItems="baseline" columnGap={0.75}>
      <Typography noWrap sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.25 }}>{near ?? full}</Typography>
      <Typography noWrap sx={{ fontSize: 13.5, color: "text.secondary", lineHeight: 1.25 }}>{near ? full : day.format("ddd")}</Typography>
    </Stack>
  );
}

/** One line of the form that opens a list. */
function PickRow({ label, value, problem, onClick }: { label: string; value?: string; problem: string | null; onClick: () => void }) {
  return (
    <ButtonBase onClick={onClick} sx={{ width: "100%", minHeight: 50, pl: 1.75, pr: 1.25, py: 0.75, justifyContent: "flex-start", textAlign: "left" }}>
      <Typography sx={LABEL}>{label}</Typography>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          sx={{ fontSize: 16, fontWeight: value ? 600 : 400, lineHeight: 1.25, color: value ? "text.primary" : problem ? "error.main" : "text.secondary" }}
        >
          {value ?? problem ?? "Pick a book"}
        </Typography>
        {value && problem ? <Typography sx={{ fontSize: 13, color: "error.main" }}>{problem}</Typography> : null}
      </Box>
      <ChevronRight sx={{ fontSize: 20, color: "text.secondary" }} />
    </ButtonBase>
  );
}

/** One tap instead of a search or typing; the row slides sideways. */
function Suggestions({ label, items, onPick }: { label: string; items: { id: string; text: string }[]; onPick: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <Stack
      direction="row"
      role="group"
      aria-label={label}
      gap={0.75}
      sx={{ px: 1.25, pb: 1.25, borderTop: "0 !important", overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}
    >
      {items.map((item) => (
        <Chip key={item.id} label={item.text} variant="outlined" onClick={() => onPick(item.id)} sx={{ height: 36, maxWidth: 230, flexShrink: 0, fontSize: 14 }} />
      ))}
    </Stack>
  );
}

function TextRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack component="label" direction="row" alignItems="center" sx={{ minHeight: 50, pl: 1.75, pr: 1.25 }}>
      <Typography component="span" sx={LABEL}>
        {label}
      </Typography>
      {children}
    </Stack>
  );
}

/**
 * An entry on a phone: the amount first, then DR or CR in words, then the two
 * books. Most entries are an amount, one tap on a usual book, and Save.
 */
export function PhoneEntryForm({ form }: { form: EntryForm }) {
  const { book, linked, lines, twin, date, amount, type, problem, busy, editing } = form;
  /** The book, the linked one, or that of a line, by its key. */
  const [picking, setPicking] = useState<string | null>(null);
  /** The same two in the other company. */
  const [pickingThere, setPickingThere] = useState<"book" | "linked" | null>(null);
  const pickingLine = lines?.find((line) => line.key === picking);
  const amountRef = useRef<HTMLInputElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const calculator = useAmountCalculator(form);
  const sending = busy && form.files.length > 0;
  const note = <PictureNote reading={form.reading} picture={form.picture} onClear={form.clearPicture} />;

  // Attached at the foot of the form, it filled in the boxes at the top.
  const filled = !!form.picture;
  useEffect(() => {
    if (filled) content.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [filled]);

  const save = async (another: boolean) => {
    // Back to the amount within this tap, or an iPhone would close its keyboard.
    if (another && !form.firstProblem && !form.files.length) amountRef.current?.focus();
    if (form.firstProblem) content.current?.scrollTo({ top: 0, behavior: "smooth" });
    if ((await form.save(another)) && another) {
      content.current?.scrollTo({ top: 0 });
      amountRef.current?.focus();
    }
  };
  const done = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    (event.target as HTMLElement).blur();
  };

  return (
    <>
      <DialogContent ref={content} sx={{ pt: "2px !important", pb: 1.5, ...(sending ? { opacity: 0.5, pointerEvents: "none" } : null) }}>
        <Stack gap={1.25}>
          {form.saved ? (
            <Alert severity="success" sx={{ py: 0 }}>
              Saved {form.saved.text}
              {form.saved.count > 1 ? `. ${form.saved.count} entries so far` : ""}
            </Alert>
          ) : null}

          {form.filesFirst ? <AttachmentThumbs files={form.files} onRemove={form.removeFile} /> : null}
          {form.filesFirst || form.picture ? note : null}

          <Box>
            <Stack
              direction="row"
              alignItems="center"
              sx={{ ...typeBox, px: 1.75, borderRadius: "10px", ...(problem("amount") ? { borderColor: "error.main" } : null) }}
            >
              <Typography aria-hidden sx={{ mr: 0.75, fontSize: 24, fontWeight: 700, color: "text.secondary" }}>
                ₹
              </Typography>
              <InputBase
                // The amount of a shared picture is read: no keyboard over it.
                autoFocus={!form.filesFirst}
                inputRef={amountRef}
                value={form.amountText}
                onChange={(event) => form.setAmountText(event.target.value)}
                onKeyDown={(event) => {
                  done(event);
                  if (event.key === "Enter" && !linked && !lines) setPicking("linked");
                }}
                placeholder="0"
                inputProps={{ inputMode: "decimal", enterKeyHint: "next", autoComplete: "off", "aria-label": "Amount" }}
                sx={{ flex: 1, "& input": { py: 1, fontSize: "28px !important", fontWeight: 700, letterSpacing: "-0.02em" } }}
              />
              {/* With commas: a zero too many shows at once. */}
              {amount !== null && amount >= 1000 ? (
                <Typography sx={{ ml: 1, fontSize: 13, fontWeight: 600, color: "text.secondary" }}>{currency(amount).trim()}</Typography>
              ) : null}
              {calculator.button({ ml: 0.5, mr: -1.25, width: 44, height: 44 })}
            </Stack>
            {problem("amount") ? <Typography sx={{ mt: 0.25, ml: 0.5, fontSize: 13, color: "error.main" }}>{problem("amount")}</Typography> : null}
          </Box>

          <Box role="radiogroup" aria-label="Type" sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 }}>
            {(["DR", "CR"] as const).map((value) => {
              const on = type === value;
              const color = value === "CR" ? "success" : "error";
              return (
                <ButtonBase
                  key={value}
                  role="radio"
                  aria-checked={on}
                  onClick={() => form.setType(value)}
                  sx={{ minHeight: 54, px: 1.25, py: 0.75, flexDirection: "column", borderRadius: "10px", border: "1.5px solid", borderColor: on ? `${color}.main` : tokens.edge, bgcolor: on ? `${color}.light` : "#fff", color: on ? `${color}.main` : "text.primary", boxShadow: on ? "none" : tokens.shadowSm, transition: "background-color .15s, border-color .15s, color .15s" }}
                >
                  <Typography sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2 }}>{value}</Typography>
                  {/* A long name is cut short, never the word up or down. */}
                  <Stack component="span" direction="row" gap={0.5} sx={{ maxWidth: "100%", fontSize: 13, fontWeight: 500, color: on ? "inherit" : "text.secondary" }}>
                    <Typography component="span" noWrap sx={{ fontSize: "inherit", fontWeight: "inherit" }}>{book?.name ?? "Book"}</Typography>
                    <Box component="span" sx={{ flexShrink: 0 }}>goes {value === "CR" ? "up" : "down"}</Box>
                  </Stack>
                </ButtonBase>
              );
            })}
          </Box>

          <Box sx={CARD}>
            <PickRow label="Book" value={book?.name} problem={problem("book")} onClick={() => setPicking("book")} />
            {lines ? (
              <SplitLines form={form} problem={problem("linked")} picker={(line) => <LineBook line={line} onOpen={() => setPicking(line.key)} />} />
            ) : (
              <Stack direction="row" alignItems="center" sx={{ pr: 0.75 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <PickRow label="Linked book" value={linked?.name} problem={problem("linked")} onClick={() => setPicking("linked")} />
                </Box>
                {twin?.on ? null : <SplitButton onSplit={form.split} sx={{ minHeight: 40, px: 1.25 }} />}
              </Stack>
            )}
            {linked || lines ? null : (
              <Suggestions
                label={`Often used with ${book?.name}`}
                items={form.usual.map((item) => ({ id: item.id, text: item.name }))}
                onPick={(id) => form.setLinked(form.usual.find((item) => item.id === id) ?? null)}
              />
            )}
            <Stack direction="row" alignItems="center" sx={{ minHeight: 50, pl: 1.75, pr: 0.5 }}>
              <Typography sx={LABEL}>Date</Typography>
              <Box sx={{ position: "relative", flex: 1, minWidth: 0, py: 0.75, borderRadius: 2, "&:focus-within": { outline: `2px solid ${tokens.brass}` } }}>
                {date ? <DayName date={date} /> : <Typography sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.25 }}>{form.dateText}</Typography>}
                {problem("date") ? <Typography sx={{ fontSize: 13, color: "error.main" }}>{problem("date")}</Typography> : null}
                {/* The phone's own calendar opens on a tap anywhere on the date. */}
                <input
                  type="date"
                  aria-label="Date"
                  value={date ? dayjs(date).format("YYYY-MM-DD") : ""}
                  min={dayjs(form.fyStart).format("YYYY-MM-DD")}
                  max={dayjs(form.fyEnd).format("YYYY-MM-DD")}
                  onChange={(event) => event.target.value && form.setDate(dayjs(event.target.value).toDate())}
                  onClick={(event) => {
                    try {
                      event.currentTarget.showPicker();
                    } catch {
                      // Opens by itself where it cannot be asked to.
                    }
                  }}
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, border: 0, cursor: "pointer" }}
                />
              </Box>
              <IconButton aria-label="Day before" onClick={() => form.shiftDate(-1)} sx={{ width: 44, height: 44 }}>
                <ChevronLeft />
              </IconButton>
              <IconButton aria-label="Day after" onClick={() => form.shiftDate(1)} sx={{ width: 44, height: 44 }}>
                <ChevronRight />
              </IconButton>
            </Stack>
          </Box>

          {twin?.on ? (
            <TwinBooks
              twin={twin}
              tried={form.tried}
              picker={(which) => (
                <PickRow
                  key={which}
                  label={which === "book" ? "Book" : "Linked book"}
                  value={twin[which]?.name}
                  problem={null}
                  onClick={() => setPickingThere(which)}
                />
              )}
            />
          ) : twin ? (
            <TwinNote twin={twin} />
          ) : null}

          <Box sx={CARD}>
            <TextRow label="Narration">
              <InputBase
                value={form.particular}
                onChange={(event) => form.setParticular(event.target.value)}
                onKeyDown={done}
                placeholder="Optional"
                inputProps={{ enterKeyHint: "done", autoComplete: "off" }}
                sx={{ flex: 1 }}
              />
            </TextRow>
            {form.particular.trim() ? null : (
              <Suggestions
                label="Narrations used before"
                items={form.pastNotes.slice(0, 5).map((text) => ({ id: text, text }))}
                onPick={form.setParticular}
              />
            )}
            <TextRow label="Cheque / UPI">
              <InputBase
                value={form.reference}
                onChange={(event) => form.setReference(event.target.value)}
                onKeyDown={done}
                placeholder="Reference number"
                inputProps={{ maxLength: 40, enterKeyHint: "done", autoComplete: "off" }}
                sx={{ flex: 1 }}
              />
            </TextRow>
          </Box>

          {editing ? (
            <EntryAttachments entry={form.withBills} sx={{ height: 44 }} />
          ) : (
            <>
              <AttachmentPicker files={form.files} hideFiles={form.filesFirst} onAdd={form.addFiles} onRemove={form.removeFile} buttonSx={{ height: 44, flex: "1 1 auto" }} />
              {form.filesFirst || form.picture ? null : note}
            </>
          )}
          {twin ? <TwinButton twin={twin} sx={{ height: 44 }} /> : null}
        </Stack>
      </DialogContent>

      {form.error ? (
        <Alert severity="error" sx={{ mx: 1.75, mb: 0.5, flexShrink: 0 }}>
          {form.error}
        </Alert>
      ) : null}
      <DialogActions sx={{ borderTop: 1, borderColor: "divider" }}>
        {editing ? null : (
          <Button variant="outlined" disabled={busy} onClick={() => void save(true)}>
            Save and add next
          </Button>
        )}
        <Button
          variant="contained"
          disabled={busy}
          onClick={() => void save(false)}
          startIcon={sending ? <CircularProgress color="inherit" size={16} /> : undefined}
        >
          {sending ? "Sending…" : "Save entry"}
        </Button>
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
