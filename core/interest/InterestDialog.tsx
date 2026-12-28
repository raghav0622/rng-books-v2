"use client";

import { DateBox } from "@/components/DateBox";
import { Box, CloseButton, Dialog, Stack, Typography } from "@/components/ui";
import { currency, fireDate } from "@/schema-utils";
import { Add, ContentCopyRounded } from "@mui/icons-material";
import { Button, Checkbox, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField } from "@mui/material";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { useCopy } from "../book/BookDetails";
import { bookKind } from "../insights/classify";
import { useKeyboard } from "../keyboard/keyboardContext";
import { useFYWatch } from "../state";
import { tokens } from "../theme/theme";
import { kindOfRecord, money } from "../utils/drcr";
import { remember, remembered } from "../utils/remembered";
import type { BookEntry } from "../voucher/_schema";
import { Rate, interestLedger, interestNote, interestOn, lastInterest, otherWay, rateText, readInterestNote } from "./interest";

export type InterestBook = { id: string; name: string; recordType: string; locked?: boolean; transactions: BookEntry[] };

const LAST_RATE = "rng-books:interest-rate";
const shown = (date: Date) => dayjs(date).format("DD-MM-YY");
const rupees = (value: number) => currency(Math.abs(value)).trim();

/** Interest on a loan, a party or a deposit for each day's balance; one press makes the entry. */
export function InterestDialog({ book, onClose }: { book: InterestBook; onClose: () => void }) {
  const fy = useFYWatch();
  const keyboard = useKeyboard();
  const { copy, snackbar } = useCopy();
  const kind = kindOfRecord(book.recordType);
  const rows = useMemo(() => book.transactions.map((row) => ({ ...row, date: fireDate(row.date) })), [book.transactions]);

  // Goes on from the day after the last interest, at the same rate.
  const [last] = useState(() => lastInterest(rows, book.id));
  const [start] = useState(() => {
    const [first, end] = [fireDate(fy.fyStart), fireDate(fy.fyEnd)];
    const from = last ? dayjs(last.to).add(1, "day").toDate() : (rows[0]?.date ?? first);
    const today = dayjs().startOf("day").toDate();
    const monthEnd = dayjs(from).endOf("month").startOf("day").toDate();
    const to = today >= from ? today : monthEnd;
    const rate = last ?? remembered<Rate>(LAST_RATE);
    return { from, to: to > end ? end : to, rate: rate ? String(rate.rate) : "", per: rate?.per ?? ("year" as const) };
  });
  const [from, setFrom] = useState(start.from);
  const [to, setTo] = useState(start.to);
  const [rateWords, setRateWords] = useState(start.rate);
  const [per, setPer] = useState<Rate["per"]>(start.per);
  const [chosen, setChosen] = useState(false);
  const [whole, setWhole] = useState(true);
  const [simple, setSimple] = useState(false);

  const rate = { rate: Number(rateWords) || 0, per };
  const isInterest = (row: BookEntry) => !!readInterestNote(row.particular);
  const added = rows.some(isInterest);
  const { lines, total } = interestOn(rows, { from, to, ...rate, without: simple ? isInterest : undefined });
  const amount = whole ? Math.round(Math.abs(total)) : Math.abs(total);
  const get = total > 0 === (kind === "account");
  const balance = (value: number) => money(value, kind).replace("₹", "");

  const make = () => {
    remember(LAST_RATE, rate);
    const known = fy.ledgers.some((ledger) => ledger.id === last?.ledger) ? last?.ledger : null;
    const guess = interestLedger(fy.ledgers.map((ledger) => ({ id: ledger.id, name: ledger.name, kind: bookKind(ledger, fy.groups) })), { name: book.name, get });
    onClose();
    keyboard?.openEntry({
      bookId: book.id,
      prefill: { date: to, amount, type: total > 0 ? "CR" : "DR", secondaryBook: known ?? guess?.id ?? null, particular: interestNote({ from, to, ...rate }) },
    });
  };
  const working = () =>
    [
      `Interest on ${book.name}`,
      `${rateText(rate)}, ${shown(from)} to ${shown(to)}`,
      ...lines.map((line) => `${shown(line.from)} to ${shown(line.to)}: ${line.days} days on ${rupees(line.balance)} = ${rupees(line.interest)}`),
      `Total ${rupees(amount)}`,
    ].join("\n");

  const right = { textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" } as const;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        Interest on {book.name}
        <CloseButton onClick={onClose} />
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(2, minmax(0,1fr))", pt: 0.5 }}>
          <TextField
            size="small"
            label="Rate"
            autoFocus={!start.rate}
            value={rateWords}
            onChange={(event) => {
              const words = event.target.value.replace(/[^\d.]/g, "");
              setRateWords(words);
              // Nobody takes ₹6 on 100 a month: that is a rate for a year.
              if (!chosen && per === "month" && Number(words) > 5) setPer("year");
            }}
            helperText={otherWay(rate)}
            error={rate.rate * (per === "month" ? 12 : 1) > 60}
            inputProps={{ inputMode: "decimal", autoComplete: "off" }}
          />
          <TextField select size="small" label="Counted as" value={per} onChange={(event) => {
              setPer(event.target.value as Rate["per"]);
              setChosen(true);
            }}>
            <MenuItem value="year">% a year</MenuItem>
            <MenuItem value="month">₹ on 100 a month</MenuItem>
          </TextField>
          <DateBox label="From" value={from} onChange={setFrom} />
          <DateBox label="To, this day too" value={to} onChange={setTo} error={to < from ? "Before the first day" : null} />
        </Box>
        <Stack direction="row" flexWrap="wrap" sx={{ mt: 0.5, columnGap: 1 }}>
          <FormControlLabel control={<Checkbox size="small" checked={whole} onChange={(event) => setWhole(event.target.checked)} />} label="Round to the rupee" />
          {added ? (
            <FormControlLabel control={<Checkbox size="small" checked={simple} onChange={(event) => setSimple(event.target.checked)} />} label="No interest on interest added before" />
          ) : null}
        </Stack>

        <Box sx={{ mt: 0.75, border: 1, borderColor: "divider", borderRadius: "10px", overflow: "hidden" }}>
          <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ px: 1.5, py: 1.25, bgcolor: tokens.soft }}>
            <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
              {!rate.rate ? "Type the rate" : !total ? "Nothing was owed in these days" : get ? "Interest you get" : "Interest you pay"}
            </Typography>
            <Typography sx={{ fontSize: 22, fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.2 }}>{rupees(amount)}</Typography>
          </Stack>
          {lines.length && rate.rate ? (
            <Box role="table" aria-label="Working" sx={{ display: "grid", gridTemplateColumns: "1fr auto auto auto", fontSize: 13, "& > *": { display: "contents" }, "& > * > *": { px: 1, py: 0.6, borderTop: 1, borderColor: "divider" }, "& > * > *:first-of-type": { pl: 1.5 }, "& > * > *:last-of-type": { pr: 1.5 } }}>
              <Box role="row">
                {["Days", "", "Balance", "Interest"].map((head, i) => (
                  <Box key={i} role="columnheader" sx={{ color: "text.secondary", fontSize: 12.5, ...(i ? right : null) }}>{head}</Box>
                ))}
              </Box>
              {lines.map((line) => (
                <Box role="row" key={line.from.getTime()}>
                  <Box role="cell">{shown(line.from)} to {shown(line.to)}</Box>
                  <Box role="cell" sx={{ ...right, color: "text.secondary" }}>{line.days}</Box>
                  <Box role="cell" sx={right}>{balance(line.balance)}</Box>
                  <Box role="cell" sx={{ ...right, fontWeight: 600 }}>{rupees(line.interest).replace("₹", "")}</Box>
                </Box>
              ))}
            </Box>
          ) : null}
        </Box>
        <Typography sx={{ mt: 0.75, fontSize: 12.5, color: "text.secondary" }}>
          On the balance at the end of each day. {per === "year" ? "A year has 365 days." : "Every month counts as 30 days."}
          {last ? ` Interest was last added up to ${shown(last.to)}.` : ""}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" startIcon={<ContentCopyRounded />} disabled={!total} onClick={() => void copy(working(), "Working")}>Copy working</Button>
        {keyboard?.canAddEntry && !book.locked ? (
          <Button variant="contained" startIcon={<Add />} disabled={!amount} onClick={make}>Make the entry</Button>
        ) : null}
      </DialogActions>
      {snackbar}
    </Dialog>
  );
}
