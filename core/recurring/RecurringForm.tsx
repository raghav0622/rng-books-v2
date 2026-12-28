"use client";

import { Box, Stack, Typography } from "@/components/ui";
import { Button, DialogActions, DialogContent, MenuItem, TextField } from "@mui/material";
import { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { drCr, kindOfRecord } from "../utils/drcr";
import { BookPicker } from "../voucher/components/BookPicker";
import { SplitButton, SplitLines } from "../voucher/components/SplitLines";
import type { EntryBook } from "../voucher/components/useEntryForm";
import { typedPart, useSplitLines } from "../voucher/components/useSplitLines";
import { evaluateAmount } from "../voucher/keyboardEntry";
import { RecurringEntry, RepeatEvery, repeatMonths } from "./schedule";

const EVERY: [RepeatEvery, string][] = [
  [1, "Every month"],
  [3, "Every 3 months"],
  [6, "Every 6 months"],
  [12, "Every year"],
];

type RecurringBook = EntryBook & { balance: number };

/** One repeating entry, new or changed. */
export function RecurringForm({
  start,
  books,
  busy,
  onSave,
  onBack,
}: {
  start: Partial<RecurringEntry>;
  books: RecurringBook[];
  busy: boolean;
  onSave: (item: RecurringEntry) => void;
  onBack: () => void;
}) {
  const find = (id?: string | null) => books.find((row) => row.id === id) ?? null;
  const [bookId, setBookId] = useState(start.primaryBook ?? null);
  const [linkedId, setLinkedId] = useState(start.secondaryBook ?? null);
  const [type, setType] = useState(start.type ?? "DR");
  const [amountText, setAmountText] = useState(start.amount ? String(start.amount) : "");
  const [particular, setParticular] = useState(start.particular ?? "");
  const [every, setEvery] = useState<RepeatEvery>(start.every ?? 1);
  const [month, setMonth] = useState(start.month ?? new Date().getMonth() + 1);
  const [dayText, setDayText] = useState(String(start.day ?? 1));
  const [touched, setTouched] = useState(false);
  const split = useSplitLines({ start: start.parts?.map(typedPart) ?? null, amountText, bookId, findBook: find, rates: true });

  const book = find(bookId);
  const linked = find(linkedId);
  const day = Number(dayText);
  // Interest is on what is owed, so what gets the rest has to be the loan. A new one has nothing in it yet.
  const loan = split.used.some((line) => line.rate !== null) ? find(split.used.find((line) => !line.amountText.trim())?.bookId) : null;
  const notALoan = loan && (type === "DR" ? loan.balance > 0 : loan.balance < 0);
  const amount = split.lines ? split.total : evaluateAmount(amountText);
  const problems = {
    book: book ? null : "Pick the book",
    linked: split.lines
      ? (split.problem ?? (notALoan ? `Nothing is owed in ${loan.name}. Leave the loan without an amount instead` : null))
      : !linked ? "Pick the other book" : linked.id === book?.id ? "Pick a different book" : null,
    amount: amount && amount > 0 ? null : "Type the amount",
    day: Number.isInteger(day) && day >= 1 && day <= 31 ? null : "1 to 31",
  };
  const problem = (key: keyof typeof problems) => (touched ? problems[key] : null);

  const save = () => {
    setTouched(true);
    if (Object.values(problems).some(Boolean)) return;
    const parts = split.used.map((line) => ({
      book: line.book!.id,
      amount: line.rate === null && line.amountText.trim() ? line.amount : null,
      rate: line.rate,
    }));
    onSave({
      id: start.id ?? uuidv4(),
      primaryBook: book!.id,
      secondaryBook: split.lines ? parts[0].book : linked!.id,
      type,
      amount: amount!,
      particular: particular.trim() || null,
      day,
      every,
      month: every === 1 ? null : month,
      parts: parts.length > 1 ? parts : null,
    });
  };

  const others = books.filter((row) => row.id !== bookId);
  const cols = { display: "grid", gap: 1.5, gridTemplateColumns: "repeat(2, minmax(0,1fr))" } as const;
  const wide = { gridColumn: { xs: "1 / -1", sm: "auto" } };
  // The months that differ: with every 3 months these are three choices.
  const starts = Array.from({ length: every }, (_, i) => i + 1);

  return (
    <>
      <DialogContent>
        <Box sx={{ ...cols, pt: 0.5 }}>
          <Box sx={wide}>
            <BookPicker size="small" label="Book" options={books} value={book} onChange={(next) => setBookId(next?.id ?? null)} />
            {problem("book") ? <Typography variant="caption" color="error">{problem("book")}</Typography> : null}
          </Box>
          {split.lines ? null : (
            <Box sx={wide}>
              <Stack direction="row" gap={1} alignItems="center">
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <BookPicker size="small" label="Linked book" options={others} value={linked} onChange={(next) => setLinkedId(next?.id ?? null)} />
                </Box>
                <SplitButton onSplit={() => split.split({ bookId: linkedId })} sx={{ height: 40 }} />
              </Stack>
              {problem("linked") ? <Typography variant="caption" color="error">{problem("linked")}</Typography> : null}
            </Box>
          )}
          <TextField
            size="small"
            label="Amount"
            inputProps={{ inputMode: "decimal", autoComplete: "off" }}
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            error={!!problem("amount")}
            helperText={problem("amount")}
          />
          <TextField select size="small" label="Type" value={type} onChange={(event) => setType(event.target.value as "CR" | "DR")}>
            <MenuItem value="DR">DR</MenuItem>
            <MenuItem value="CR">CR</MenuItem>
          </TextField>
          {split.lines ? (
            <Box sx={{ gridColumn: "1 / -1" }}>
              <Box sx={{ border: 1, borderColor: "divider", borderRadius: "10px" }}>
                <SplitLines
                  form={{
                    ...split,
                    amount,
                    removeLine: (key) => {
                      const last = split.takeOut(key);
                      if (last) setLinkedId(last.bookId);
                    },
                  }}
                  problem={problem("linked")}
                  picker={(line) => (
                    <BookPicker
                      bare
                      label={line.less ? "Pick what is taken off" : "Pick a book"}
                      options={others}
                      value={line.book}
                      onChange={(next) => split.setLine(line.key, { bookId: next?.id ?? null })}
                    />
                  )}
                />
              </Box>
              <Typography sx={{ mt: 0.75, fontSize: 12.5, color: "text.secondary" }}>
                A loan EMI: leave the loan without an amount and type the yearly rate for its interest, such as 9.5%. The interest is
                worked out each time on what is still owed.
              </Typography>
            </Box>
          ) : null}
          <TextField select size="small" label="Comes" value={every} onChange={(event) => setEvery(Number(event.target.value) as RepeatEvery)} sx={every === 1 ? undefined : wide}>
            {EVERY.map(([value, label]) => (
              <MenuItem key={value} value={value}>{label}</MenuItem>
            ))}
          </TextField>
          {every === 1 ? null : (
            <TextField select size="small" label="In" value={((month - 1) % every) + 1} onChange={(event) => setMonth(Number(event.target.value))}>
              {starts.map((value) => (
                <MenuItem key={value} value={value}>{repeatMonths({ every, month: value })}</MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            size="small"
            type="number"
            label="Day of month"
            value={dayText}
            inputProps={{ min: 1, max: 31, inputMode: "numeric" }}
            onChange={(event) => setDayText(event.target.value)}
            error={!!problem("day")}
            helperText={problem("day")}
          />
          <TextField
            size="small"
            label="Narration (optional)"
            value={particular}
            onChange={(event) => setParticular(event.target.value)}
            sx={{ gridColumn: every === 1 ? "1 / -1" : { xs: "1 / -1", sm: "auto" } }}
          />
        </Box>
        {book ? (
          <Typography sx={{ mt: 1.25, fontSize: 12.5, color: "text.secondary" }}>
            {book.name} goes {type === "DR" ? "down" : "up"} ({drCr(type === "CR" ? 1 : -1, kindOfRecord(book.recordType))} in it).
            {day > 28 ? " In shorter months the last day is used." : ""}
            {every > 1 ? " You are reminded a week before, and on the day." : ""}
          </Typography>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button color="inherit" disabled={busy} onClick={onBack}>Back</Button>
        <Button variant="contained" disabled={busy} onClick={save}>Save</Button>
      </DialogActions>
    </>
  );
}
