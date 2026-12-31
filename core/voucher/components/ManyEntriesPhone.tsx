"use client";

import { Amount, Box, ButtonBase, IconButton, Stack, Typography } from "@/components/ui";
import { inColour } from "@/core/group/Block";
import { bookColour } from "@/core/group/colours";
import { useGroupColours } from "@/core/group/useColours";
import { figure, tokens } from "@/core/theme/theme";
import { balanceColor, drCr, kindOfRecord } from "@/core/utils/drcr";
import { DeleteOutline } from "@mui/icons-material";
import { Button, DialogActions, DialogContent, InputBase } from "@mui/material";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { evaluateAmount, isSum, stepDate, typeFromAmountKey, usualBooks } from "../keyboardEntry";
import { type FullLine, isUsed } from "../manyEntries";
import { BookSheet } from "./BookSheet";
import { type DateForm, EntryDate, wordBox } from "./EntryDate";
import { EntryHead } from "./EntryHead";
import { Keypad } from "./Keypad";
import { ClearButton, saveWords } from "./ManyEntriesTable";
import { SumInput } from "./SumInput";
import type { EntryBook } from "./useEntryForm";
import { type ManyForm, dayText } from "./useManyEntries";

/** On a phone: what is typed so far as short lines, and the one being typed as a card over large keys. */
export function ManyEntriesPhone({ form, title }: { form: ManyForm; title: string }) {
  const { full, fixed, findBook, balances, totals, after, books, busy } = form;
  const colours = useGroupColours();
  const [openKey, setOpenKey] = useState(() => (full.find((line) => !isUsed(line)) ?? full[0]).key);
  const [picking, setPicking] = useState<"book" | "linked" | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const line = full.find((one) => one.key === openKey) ?? full[full.length - 1];
  const { key } = line;
  const book = findBook(line.bookId);
  const linked = findBook(line.linkedId);
  const amount = evaluateAmount(line.amountText);
  const wrong = form.problems(line);
  const side = line.type === "CR" ? "success.main" : "error.main";

  useEffect(() => {
    const timer = setTimeout(() => {
      amountRef.current?.focus({ preventScroll: true });
      card.current?.scrollIntoView({ block: "nearest" });
    }, 60);
    return () => clearTimeout(timer);
  }, [key]);

  const next = () => {
    if (!isUsed(line)) return setPicking("linked");
    // An empty line always stands at the end.
    setOpenKey(full[full.length - 1].key);
  };
  const save = async () => {
    const first = await form.save();
    if (first) setOpenKey(first.key);
  };
  const date: DateForm = {
    date: line.wrongDate === undefined ? line.date : null,
    dateText: line.wrongDate ?? dayText(line.date),
    fyStart: form.fyStart,
    fyEnd: form.fyEnd,
    setDate: (to) => form.change(key, { date: to }),
    shiftDate: (days) => form.change(key, { date: stepDate(line.date, days, form) }),
    problem: (box) => (box === "date" ? wrong.date ?? null : null),
  };
  const usual = (() => {
    if (picking !== "linked" || !book) return [];
    const rows = [...form.fy.accounts, ...form.fy.ledgers].find((row) => row.id === book.id)?.transactions ?? [];
    return usualBooks(rows as never, book.id, line.type).map(findBook).filter((row): row is EntryBook => !!row && !row.locked);
  })();

  const bookButton = (which: "book" | "linked", own: EntryBook | null, label: string) => (
    <ButtonBase
      onClick={() => setPicking(which)}
      style={inColour(own ? bookColour(own, colours) : undefined)}
      sx={{ flex: "1 1 0", minWidth: 0, minHeight: 46, px: 1.5, py: 0.5, flexDirection: "column", alignItems: "flex-start", justifyContent: "center", borderRadius: "14px", textAlign: "left", bgcolor: own ? "var(--c)" : "#fff", color: own ? "var(--on)" : "text.secondary", ...(wrong[which] ? { boxShadow: "inset 0 0 0 1.5px #A2453B" } : null) }}
    >
      <Typography component="span" sx={{ fontSize: 12.5, lineHeight: 1.25, color: wrong[which] ? "error.main" : "text.secondary" }}>{wrong[which] ?? label}</Typography>
      <Typography component="span" noWrap sx={{ maxWidth: "100%", fontSize: 15.5, fontWeight: own ? 650 : 500, lineHeight: 1.25 }}>{own?.name ?? "Pick a book"}</Typography>
    </ButtonBase>
  );

  const short = (one: FullLine, at: number) => {
    const other = findBook(one.linkedId);
    const own = findBook(one.bookId);
    const sum = evaluateAmount(one.amountText);
    const balance = balances.get(one.key);
    const bad = Object.values(form.problems(one))[0] ?? (form.repeats.has(one.key) ? "Entered already" : undefined);
    if (!isUsed(one)) return null;
    return (
      <ButtonBase
        key={one.key}
        onClick={() => setOpenKey(one.key)}
        style={inColour(other ? bookColour(other, colours) : undefined)}
        sx={{ width: "100%", minHeight: 48, gap: 1, px: 0.5, py: 0.5, textAlign: "left", borderTop: `1px solid ${tokens.line}`, "&:first-of-type": { borderTop: 0 } }}
      >
        <Box component="span" sx={{ width: 34, height: 34, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: "11px", bgcolor: "var(--c)", color: "var(--on)", fontSize: 13.5, fontWeight: 700 }}>{at + 1}</Box>
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="span" noWrap sx={{ display: "block", fontSize: 14.5, fontWeight: 650, lineHeight: 1.3 }}>{other?.name ?? "No linked book"}</Typography>
          <Typography component="span" noWrap sx={{ display: "block", fontSize: 12.5, lineHeight: 1.3, color: bad ? "error.main" : "text.secondary" }}>
            {bad ?? [dayText(one.date), fixed ? "" : own?.name, one.particular].filter(Boolean).join(" · ")}
          </Typography>
        </Box>
        <Box component="span" sx={{ ...figure, flexShrink: 0, textAlign: "right" }}>
          <Box component="span" sx={{ display: "block", fontSize: 15.5, lineHeight: 1.25, color: one.type === "CR" ? "success.main" : "error.main" }}>{sum ? <Amount value={sum} /> : "—"}</Box>
          <Box component="span" sx={{ display: "block", fontSize: 12.5, fontWeight: 500, color: "text.secondary" }}>{balance === undefined ? one.type : <Amount value={balance} dc={drCr(balance, kindOfRecord(fixed!.recordType))} />}</Box>
        </Box>
      </ButtonBase>
    );
  };

  return (
    <>
      <EntryHead title={title} note={totals.count ? `${totals.count} ${totals.count === 1 ? "entry" : "entries"}, not saved yet` : undefined} onClose={form.close} />
      <DialogContent sx={{ flex: "1 1 auto", px: "12px", pt: "0 !important", pb: 1 }}>
        {full.map((one, at) =>
          one.key !== key ? short(one, at) : (
            <Stack key={key} ref={card} gap="6px" sx={{ my: 0.5, p: "8px", borderRadius: "18px", bgcolor: tokens.soft, "& .MuiInputBase-root, & > div > div": { bgcolor: "#fff" } }}>
              <Stack direction="row" alignItems="center" sx={{ height: 54, pl: 1.25, pr: 0.5, gap: 0.5, borderRadius: "14px", ...(wrong.amount ? { boxShadow: "inset 0 0 0 1.5px #A2453B" } : null) }}>
                <Typography component="span" sx={{ fontSize: 13.5, fontWeight: 650, color: "text.secondary" }}>{at + 1}</Typography>
                <Box
                  component={SumInput}
                  ref={amountRef}
                  data-keypad
                  inputMode="none"
                  aria-label="Amount"
                  placeholder="0"
                  value={line.amountText}
                  onValue={(amountText: string) => form.change(key, { amountText })}
                  onBlur={() => amount !== null && isSum(line.amountText) && form.change(key, { amountText: String(amount) })}
                  onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
                    const type = typeFromAmountKey(event, line.type, event.currentTarget.selectionStart === 0);
                    if (event.key !== "Enter" && !type) return;
                    event.preventDefault();
                    if (type) form.change(key, { type });
                    else if (event.ctrlKey || event.metaKey) void save();
                    else if (linked) next();
                    else setPicking("linked");
                  }}
                  sx={{ flex: 1, minWidth: 0, width: "100%", border: 0, outline: "0 !important", bgcolor: "transparent", font: "inherit", ...figure, fontSize: "28px !important", textAlign: "right", color: side }}
                />
                <ButtonBase aria-label={`${line.type}: change to ${line.type === "CR" ? "DR" : "CR"}`} onClick={() => form.change(key, { type: line.type === "CR" ? "DR" : "CR" })} sx={{ width: 56, height: 44, borderRadius: "12px", bgcolor: tokens.soft, fontSize: 16, fontWeight: 750, color: side }}>
                  {line.type}
                </ButtonBase>
              </Stack>
              {wrong.amount ? <Typography sx={{ px: 1, fontSize: 13, fontWeight: 600, color: "error.main" }}>{wrong.amount}</Typography> : null}
              <Stack direction="row" gap="6px">
                {fixed ? null : bookButton("book", book, "Book")}
                {bookButton("linked", linked, "Linked book")}
              </Stack>
              <Stack direction="row" gap="6px">
                <EntryDate form={date} />
                <InputBase value={line.reference} onChange={(event) => form.change(key, { reference: event.target.value })} placeholder="Cheque / UPI" inputProps={{ "aria-label": "Cheque / UPI", maxLength: 40, enterKeyHint: "done", autoComplete: "off" }} sx={{ ...wordBox, flex: "1 1 0", minWidth: 0 }} />
              </Stack>
              <Stack direction="row" gap="6px" alignItems="center">
                <InputBase value={line.particular} onChange={(event) => form.change(key, { particular: event.target.value })} placeholder="Narration" inputProps={{ "aria-label": "Narration", enterKeyHint: "done", autoComplete: "off" }} sx={{ ...wordBox, flex: "1 1 0", minWidth: 0 }} />
                {isUsed(line) ? (
                  <IconButton aria-label={`Remove line ${at + 1}`} onClick={() => (form.remove(key), setOpenKey(full[full.length - 1].key))} sx={{ width: 44, height: 44, color: "error.main" }}>
                    <DeleteOutline sx={{ fontSize: 21 }} />
                  </IconButton>
                ) : null}
              </Stack>
            </Stack>
          )
        )}
        <Stack direction="row" justifyContent="flex-end"><ClearButton form={form} /></Stack>
      </DialogContent>
      <DialogActions sx={{ flexDirection: "column", flexWrap: "nowrap", alignItems: "stretch", pt: "6px !important", flexShrink: 0 }}>
        {form.said ? (
          <Typography role="alert" sx={{ fontSize: 13.5, fontWeight: 600, color: "error.main" }}>{form.said}</Typography>
        ) : totals.count ? (
          <Stack direction="row" justifyContent="space-between" flexWrap="wrap" columnGap={1.5} sx={{ ...figure, px: 0.5, fontSize: 13.5 }}>
            {totals.CR ? <Box component="span" sx={{ color: "success.main" }}>CR <Amount value={totals.CR} /></Box> : null}
            {totals.DR ? <Box component="span" sx={{ color: "error.main" }}>DR <Amount value={totals.DR} /></Box> : null}
            {after !== null ? <Box component="span" sx={{ ml: "auto" }}>After <Box component="span" sx={{ color: balanceColor(after) }}><Amount value={after} dc={drCr(after, kindOfRecord(fixed!.recordType))} /></Box></Box> : null}
          </Stack>
        ) : null}
        <Keypad box={amountRef} />
        <Stack direction="row" gap="6px" sx={{ height: 52, "& > button": { height: "100%", px: 1, borderRadius: "18px", whiteSpace: "nowrap" } }}>
          <Button variant="outlined" disabled={busy} onClick={next} sx={{ flex: "1 1 0", fontSize: 16 }}>Next entry</Button>
          <Button variant="contained" disabled={busy || !totals.count} onClick={() => void save()} sx={{ flex: "1.4 1 0", fontSize: 18, fontWeight: 700 }}>{saveWords(totals.count)}</Button>
        </Stack>
      </DialogActions>
      {picking ? (
        <BookSheet
          title={picking === "book" ? "Book" : "Linked book"}
          books={books.filter((row) => !row.locked && (picking === "book" || row.id !== line.bookId))}
          usual={picking === "book" ? undefined : usual}
          usualLabel={`Often used with ${book?.name}`}
          chosenId={(picking === "book" ? book : linked)?.id}
          onPick={(row) => {
            form.change(key, picking === "book" ? { bookId: row.id, ...(row.id === line.linkedId ? { linkedId: null } : null) } : { linkedId: row.id });
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </>
  );
}
