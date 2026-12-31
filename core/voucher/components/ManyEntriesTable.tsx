"use client";

import { Amount, Box, ButtonBase, IconButton, Stack, Typography } from "@/components/ui";
import { inColour } from "@/core/group/Block";
import { bookColour } from "@/core/group/colours";
import { useGroupColours } from "@/core/group/useColours";
import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import { figure, tokens } from "@/core/theme/theme";
import { balanceColor, drCr, kindOfRecord } from "@/core/utils/drcr";
import { Close } from "@mui/icons-material";
import { Button, DialogActions, DialogContent } from "@mui/material";
import { type KeyboardEvent, memo, useEffect, useId, useMemo, useRef, useState } from "react";
import { daysFromKey, evaluateAmount, isSum, parseSmartDate, stepDate, typeFromAmountKey, typeFromKey } from "../keyboardEntry";
import { type LineBox, type ManyLine, isUsed } from "../manyEntries";
import { BookPicker } from "./BookPicker";
import { EntryHead } from "./EntryHead";
import { type AskForBook, useNewBook } from "./NewBook";
import { SumInput } from "./SumInput";
import type { EntryBook } from "./useEntryForm";
import { type ManyForm, dayText } from "./useManyEntries";

/** From this width a line is one row; below it two, without the balance. */
const ONE_ROW = "@media (min-width: 1040px)";
const TWO = {
  gridTemplateColumns: "30px 88px minmax(0, 1.4fr) minmax(0, 1fr) 50px 118px 34px",
  book: `"no date book linked linked linked x" "no note note ref type amount x"`,
  fixed: `"no date linked linked linked linked x" "no note note ref type amount x"`,
};
const ONE = {
  book: { gridTemplateColumns: "32px 88px minmax(0, 1.1fr) minmax(0, 1.1fr) minmax(0, 1.5fr) 118px 50px 128px 34px", gridTemplateAreas: `"no date book linked note ref type amount x"` },
  fixed: { gridTemplateColumns: "32px 88px minmax(0, 1.2fr) minmax(0, 1.6fr) 118px 50px 128px 132px 34px", gridTemplateAreas: `"no date linked note ref type amount after x"` },
};
const gridOf = (fixed: boolean) => ({ display: "grid", gridTemplateColumns: TWO.gridTemplateColumns, gridTemplateAreas: fixed ? TWO.fixed : TWO.book, [ONE_ROW]: fixed ? ONE.fixed : ONE.book }) as const;

const cell = { position: "relative", minWidth: 0, minHeight: 38, display: "flex", alignItems: "center", borderLeft: `1px solid ${tokens.lineStrong}`, "&:focus-within": { boxShadow: `inset 0 0 0 2px ${tokens.inkSoft}`, zIndex: 1 } } as const;
const input = { width: "100%", height: 38, minWidth: 0, px: 1, border: 0, outline: "0 !important", bgcolor: "transparent", color: "inherit", font: "inherit", fontSize: 14.5, "&::placeholder": { color: tokens.muted, opacity: 1 } } as const;
const red = { boxShadow: "inset 0 0 0 2px #A2453B" } as const;

type Api = { change: ManyForm["change"]; remove: (key: string) => void; next: (from: EventTarget | null) => void; ask: AskForBook; goTo: (key: string, box: string) => void; notesFor: (id: string | null) => void };

type RowProps = {
  line: ManyLine; at: number; fixed: boolean; date: Date; bookId: string | null; type: "CR" | "DR"; books: EntryBook[]; byId: Map<string, EntryBook>;
  balance?: number; ownKind?: string; wrong: string; repeated: boolean; notes: string; year: { fyStart: Date; fyEnd: Date }; api: Api;
};

/** One entry. What it only takes over from the line above is written quietly. */
const Row = memo(function Row({ line, at, fixed, date, bookId, type, books, byId, balance, ownKind, wrong, repeated, notes, year, api }: RowProps) {
  const colours = useGroupColours();
  const [typing, setTyping] = useState<{ text: string; from: Date } | null>(null);
  const { key } = line;
  const problems = JSON.parse(wrong) as Partial<Record<LineBox, string>>;
  const used = isUsed(line);
  const book = (bookId && byId.get(bookId)) || null;
  const linked = (line.linkedId && byId.get(line.linkedId)) || null;
  const open = useMemo(() => books.filter((option) => !option.locked), [books]);
  const others = useMemo(() => open.filter((option) => option.id !== bookId), [open, bookId]);
  const amount = evaluateAmount(line.amountText);
  const quiet = used ? undefined : tokens.faint;
  const side = type === "CR" ? "success.main" : "error.main";
  const box = (name: LineBox | "note" | "ref" | "type") => ({ "data-cell": name, title: problems[name as LineBox] });
  const picker = (label: string, which: "bookId" | "linkedId", value: EntryBook | null, options: EntryBook[]) => (
    <Box sx={{ width: "100%", "& .MuiOutlinedInput-notchedOutline": { border: 0 } }}>
      <BookPicker
        bare
        label={label}
        options={options}
        value={value}
        onChange={(next, picked) => {
          api.change(key, { [which]: next?.id ?? null, ...(which === "bookId" && next?.id === line.linkedId ? { linkedId: null } : null) });
          if (picked) api.next(document.activeElement);
        }}
        onMake={(kind, name) => api.ask({ kind, name, onCreated: (made) => (api.change(key, { [which]: made.id }), api.goTo(key, which === "bookId" ? "linked" : "note")) })}
      />
    </Box>
  );
  return (
    <Box
      data-line={key}
      role="group"
      aria-label={`Line ${at + 1}`}
      sx={{ ...gridOf(fixed), borderTop: `1px solid ${tokens.lineStrong}`, bgcolor: repeated ? "#F8F0EE" : undefined, "&:hover [data-x], &:focus-within [data-x]": { opacity: 1 } }}
    >
      <Box sx={{ gridArea: "no", display: "grid", placeItems: "center", fontSize: 13, color: used ? "text.secondary" : tokens.faint }}>{at + 1}</Box>
      <Box {...box("date")} sx={{ gridArea: "date", ...cell, ...(problems.date ? red : null) }}>
        <Box
          component="input"
          aria-label="Date"
          aria-invalid={!!problems.date}
          autoComplete="off"
          value={typing?.text ?? line.wrongDate ?? dayText(date)}
          onFocus={(event: React.FocusEvent<HTMLInputElement>) => event.target.select()}
          onBlur={() => setTyping(null)}
          onChange={({ target }: React.ChangeEvent<HTMLInputElement>) => {
            const from = typing?.from ?? date;
            setTyping({ text: target.value, from });
            // Emptied, it is of the day above again.
            if (!target.value.trim()) return api.change(key, { date: undefined, wrongDate: undefined });
            const read = parseSmartDate(target.value, { ...year, base: from });
            api.change(key, read ? { date: read } : { wrongDate: target.value });
          }}
          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
            const { selectionStart, selectionEnd, value } = event.currentTarget;
            const days = daysFromKey(event.key, selectionStart === 0 && selectionEnd === value.length);
            if (!days) return;
            event.preventDefault();
            setTyping(null);
            api.change(key, { date: stepDate(date, days, year) });
            const { currentTarget } = event;
            requestAnimationFrame(() => currentTarget.select());
          }}
          sx={{ ...input, color: line.wrongDate === undefined && !line.date ? tokens.faint : "inherit" }}
        />
      </Box>
      {fixed ? null : (
        <Box {...box("book")} style={inColour(used && book ? bookColour(book, colours) : undefined)} sx={{ gridArea: "book", ...cell, bgcolor: used && book ? "var(--c)" : undefined, "& input": { color: line.bookId === undefined ? tokens.faint : undefined }, ...(problems.book ? red : null) }}>
          {picker("Book", "bookId", book, open)}
        </Box>
      )}
      <Box {...box("linked")} style={inColour(linked ? bookColour(linked, colours) : undefined)} sx={{ gridArea: "linked", ...cell, bgcolor: linked ? "var(--c)" : undefined, ...(problems.linked ? red : null) }}>
        {picker("Linked book", "linkedId", linked, others)}
      </Box>
      <Box {...box("note")} sx={{ gridArea: "note", ...cell, borderTop: `1px solid ${tokens.line}`, [ONE_ROW]: { borderTop: 0 } }}>
        <Box component="input" aria-label="Narration" placeholder={at ? "" : "Narration"} list={notes} autoComplete="off" value={line.particular} onFocus={() => api.notesFor(line.linkedId)} onChange={(event: React.ChangeEvent<HTMLInputElement>) => api.change(key, { particular: event.target.value })} sx={input} />
      </Box>
      <Box {...box("ref")} sx={{ gridArea: "ref", ...cell, borderTop: `1px solid ${tokens.line}`, [ONE_ROW]: { borderTop: 0 } }}>
        <Box component="input" aria-label="Cheque / UPI ref" placeholder={at ? "" : "Cheque / UPI"} maxLength={40} autoComplete="off" value={line.reference} onChange={(event: React.ChangeEvent<HTMLInputElement>) => api.change(key, { reference: event.target.value })} sx={input} />
      </Box>
      <Box {...box("type")} sx={{ gridArea: "type", ...cell, borderTop: `1px solid ${tokens.line}`, [ONE_ROW]: { borderTop: 0 } }}>
        <ButtonBase
          aria-label={`${type}: change to ${type === "CR" ? "DR" : "CR"}`}
          onClick={() => api.change(key, { type: type === "CR" ? "DR" : "CR" })}
          onKeyDown={(event) => {
            const next = event.ctrlKey || event.metaKey || event.altKey ? null : typeFromKey(event.key);
            if (!next) return;
            event.preventDefault();
            api.change(key, { type: next });
          }}
          sx={{ width: "100%", height: 38, fontSize: 13.5, fontWeight: 700, color: quiet ?? side }}
        >
          {type}
        </ButtonBase>
      </Box>
      <Box {...box("amount")} sx={{ gridArea: "amount", ...cell, borderTop: `1px solid ${tokens.line}`, [ONE_ROW]: { borderTop: 0 }, ...(problems.amount ? red : null) }}>
        <Box
          component={SumInput}
          aria-label="Amount"
          inputMode="decimal"
          placeholder={at ? "" : "Amount"}
          value={line.amountText}
          onValue={(amountText: string) => api.change(key, { amountText })}
          onBlur={() => amount !== null && isSum(line.amountText) && api.change(key, { amountText: String(amount) })}
          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
            const next = typeFromAmountKey(event, type, event.currentTarget.selectionStart === 0);
            if (!next) return;
            event.preventDefault();
            api.change(key, { type: next });
          }}
          sx={{ ...input, ...figure, fontSize: 15.5, textAlign: "right", color: side }}
        />
      </Box>
      {fixed ? (
        <Box sx={{ gridArea: "after", ...cell, display: "none", [ONE_ROW]: { display: "flex" }, justifyContent: "flex-end", px: 1, ...figure, fontSize: 14, whiteSpace: "nowrap", color: balance === undefined ? undefined : balanceColor(balance) }}>
          {balance === undefined ? null : <Amount value={balance} dc={drCr(balance, kindOfRecord(ownKind))} />}
        </Box>
      ) : null}
      <Box sx={{ gridArea: "x", display: "grid", placeItems: "center", borderLeft: `1px solid ${tokens.lineStrong}` }}>
        {used ? (
          <IconButton data-x tabIndex={-1} size="small" aria-label={`Remove line ${at + 1}`} onClick={() => api.remove(key)} sx={{ color: "text.secondary", "@media (hover: hover)": { opacity: 0.35 } }}>
            <Close sx={{ fontSize: 17 }} />
          </IconButton>
        ) : null}
      </Box>
    </Box>
  );
});

/** On a computer: a sheet with a line for each entry, made for the keyboard. */
export function ManyEntriesTable({ form, title }: { form: ManyForm; title: string }) {
  const { full, lines, fixed, totals, balances, after, books, said, busy } = form;
  const sheet = useRef<HTMLDivElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const missing = useNewBook();
  const notes = useId();
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const year = useMemo(() => ({ fyStart: form.fyStart, fyEnd: form.fyEnd }), [form.fyStart, form.fyEnd]);
  const byId = useMemo(() => new Map(books.map((book) => [book.id, book])), [books]);

  const goTo = (box: HTMLElement | null | undefined) => {
    box?.focus();
    if (box instanceof HTMLInputElement) box.select();
    box?.scrollIntoView({ block: "nearest" });
  };
  const boxOf = (key: string, name: string) => sheet.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(key)}"] [data-cell="${name}"] input`);
  const step = (from: EventTarget | null, by: 1 | -1) => {
    const all = Array.from(sheet.current?.querySelectorAll<HTMLInputElement>("[data-cell] input") ?? []);
    const cellFrom = (from as HTMLElement | null)?.closest?.("[data-cell]");
    const at = all.findIndex((box) => box === from || cellFrom?.contains(box));
    // From CR | DR on to the amount beside it.
    const here = at < 0 ? all.findIndex((box) => cellFrom && cellFrom.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING) - (by > 0 ? 1 : 0) : at;
    const ahead = by > 0 ? all.slice(here + 1) : all.slice(0, Math.max(0, here)).reverse();
    // The book is mostly the one of the line above.
    goTo(ahead.find((box) => box.closest("[data-cell]")!.getAttribute("data-cell") !== "book" || !box.value) ?? (by > 0 ? saveRef.current : null));
  };
  const later = (key: string, box: string) => setTimeout(() => goTo(boxOf(key, box)), 30);

  const submit = async () => {
    const wrong = await form.save();
    if (wrong) later(wrong.key, wrong.box);
  };
  const removeAt = (key: string) => {
    const at = lines.findIndex((line) => line.key === key);
    const next = lines[at + 1] ?? lines[at - 1];
    form.remove(key);
    if (next) later(next.key, "linked");
  };
  const now = useRef({ submit, removeAt, step, form, ask: missing.ask });
  now.current = { submit, removeAt, step, form, ask: missing.ask };
  // The same for as long as it is open: a line is drawn anew only when something in it changes.
  const [api] = useState<Api>(() => ({
    change: (key, next) => now.current.form.change(key, next),
    remove: (key) => now.current.removeAt(key),
    next: (from) => now.current.step(from, 1),
    ask: (wanted) => now.current.ask(wanted),
    goTo: (key, box) => later(key, box),
    notesFor: setNotesFor,
  }));

  useEffect(() => {
    const first = full.find((line) => !isUsed(line)) ?? full[0];
    const timer = setTimeout(() => goTo(boxOf(first.key, "date")), 60);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    const key = target.closest<HTMLElement>("[data-line]")?.dataset.line;
    if (event.key === "Delete" && (event.ctrlKey || event.metaKey) && key) {
      event.preventDefault();
      return removeAt(key);
    }
    const name = target.closest("[data-cell]")?.getAttribute("data-cell");
    if ((event.key === "ArrowUp" || event.key === "ArrowDown") && !event.defaultPrevented && !event.shiftKey && !event.altKey && key && (name === "ref" || name === "amount")) {
      event.preventDefault();
      const to = lines[lines.findIndex((line) => line.key === key) + (event.key === "ArrowDown" ? 1 : -1)];
      return to && goTo(boxOf(to.key, name));
    }
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      // The same key may just have picked a book from its list.
      setTimeout(() => void now.current.submit());
      return;
    }
    if (event.defaultPrevented || event.altKey || (target.closest("button") && name !== "type")) return;
    event.preventDefault();
    step(target, 1);
  };

  const heads: [string, string, boolean?][] = [["no", "#"], ["date", "Date"], ...(fixed ? [] : [["book", "Book"] as [string, string]]), ["linked", "Linked book"], ["note", "Narration"], ["ref", "Cheque / UPI"], ["type", ""], ["amount", "Amount ₹", true], ...(fixed ? [["after", "Balance after", true] as [string, string, boolean]] : [])];
  return (
    <>
      <Box
        component="form"
        noValidate
        autoComplete="off"
        sx={{ display: "contents" }}
        onKeyDownCapture={(event: KeyboardEvent) => {
          // Before the book lists, which take every Enter for a pick.
          if (event.key !== "Enter" || !event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
          event.preventDefault();
          event.stopPropagation();
          step(event.target, -1);
        }}
        onKeyDown={onKeyDown}
        onSubmit={(event: React.FormEvent) => (event.preventDefault(), void submit())}
      >
        <EntryHead title={title} onClose={form.close} />
        <DialogContent sx={{ flex: "1 1 auto", px: { sm: 2 }, pb: 1 }}>
          <Box ref={sheet} sx={{ border: `1px solid ${tokens.faint}`, borderRadius: "14px", overflow: "clip" }}>
            <Box aria-hidden sx={{ ...gridOf(!!fixed), display: "none", [ONE_ROW]: { display: "grid", ...(fixed ? ONE.fixed : ONE.book) }, position: "sticky", top: 0, zIndex: 2, bgcolor: tokens.soft, fontSize: 13, fontWeight: 600, color: "text.secondary" }}>
              {heads.map(([area, label, right]) => (
                <Box key={area} sx={{ gridArea: area, py: 0.6, textAlign: right ? "right" : area === "no" ? "center" : "left", ...(area === "no" ? { px: 0 } : { px: 1, borderLeft: `1px solid ${tokens.lineStrong}` }) }}>{label}</Box>
              ))}
            </Box>
            {full.map((line, at) => (
              <Row
                key={line.key}
                line={lines[at]}
                at={at}
                fixed={!!fixed}
                date={line.date}
                bookId={line.bookId}
                type={line.type}
                books={books}
                byId={byId}
                balance={balances.get(line.key)}
                ownKind={fixed?.recordType}
                wrong={JSON.stringify(form.problems(line))}
                repeated={form.repeats.has(line.key)}
                notes={notes}
                year={year}
                api={api}
              />
            ))}
          </Box>
          <datalist id={notes}>{form.notesOf(notesFor).map((text) => <option key={text} value={text} />)}</datalist>
        </DialogContent>
        <DialogActions sx={{ gap: 1.5, flexShrink: 0 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {said ? (
              <Typography role="alert" sx={{ fontSize: 14, fontWeight: 600, color: "error.main" }}>{said}</Typography>
            ) : (
              <Stack direction="row" flexWrap="wrap" columnGap={2} sx={{ ...figure, fontSize: 15 }}>
                <span>{totals.count} {totals.count === 1 ? "entry" : "entries"}</span>
                {totals.CR ? <Box component="span" sx={{ color: "success.main" }}>CR <Amount value={totals.CR} /></Box> : null}
                {totals.DR ? <Box component="span" sx={{ color: "error.main" }}>DR <Amount value={totals.DR} /></Box> : null}
                {after !== null ? <Box component="span">Balance after <Box component="span" sx={{ color: balanceColor(after) }}><Amount value={after} dc={drCr(after, kindOfRecord(fixed!.recordType))} /></Box></Box> : null}
              </Stack>
            )}
            <KeyboardOnly>
              <Typography variant="caption" color="text.secondary" component="div">
                Enter: next · Shift + Enter: back · C / D in the amount · Ctrl + Delete: remove line · Ctrl + Enter: save all
              </Typography>
            </KeyboardOnly>
          </Box>
          <ClearButton form={form} />
          <Button ref={saveRef} type="submit" variant="contained" disabled={busy} sx={{ minWidth: 170, minHeight: 48, borderRadius: "16px", fontSize: 17, fontWeight: 700, whiteSpace: "nowrap" }}>
            {saveWords(totals.count)}
          </Button>
        </DialogActions>
      </Box>
      {/* Not inside the form: Enter in it must not save the entries. */}
      {missing.window}
    </>
  );
}

export const saveWords = (count: number) => (count ? `Save ${count} ${count === 1 ? "entry" : "entries"}` : "Save entries");

export function ClearButton({ form }: { form: ManyForm }) {
  if (form.cleared) return <Button color="inherit" onClick={form.bringBack} sx={{ flexShrink: 0 }}>Bring back</Button>;
  return form.totals.count ? <Button color="inherit" onClick={form.clear} sx={{ flexShrink: 0 }}>Clear all</Button> : null;
}
