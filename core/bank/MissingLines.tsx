"use client";

import { RowChunks, useRowWindow } from "@/components/LongList";
import { Box, ButtonBase, IconButton, Stack, Typography } from "@/components/ui";
import { currency, fireDateString } from "@/schema-utils";
import { Close, KeyboardArrowDown } from "@mui/icons-material";
import { Button, Checkbox } from "@mui/material";
import { memo, useCallback, useMemo, useState } from "react";
import { BookSheet } from "../voucher/components/BookSheet";
import type { EntryBook } from "../voucher/components/useEntryForm";
import { usualBooks } from "../voucher/keyboardEntry";
import type { BookEntry } from "../voucher/_schema";
import { figure, tray, trayLine } from "../theme/theme";
import { tokens } from "../theme/tokens";
import type { BankLine } from "./parseStatement";
import type { Suggestion } from "./suggestBooks";

export const sideColor = (type: "CR" | "DR") => (type === "CR" ? "success.main" : "error.main");
export const signed = (type: "CR" | "DR", amount: number) => `${type === "CR" ? "+" : "−"} ${currency(amount).trim()}`;

/** Why a book was filled in. */
const reason = ({ from, times }: Suggestion) =>
  from === "past"
    ? times === 1 ? "same as an earlier entry" : `same as ${times} earlier entries`
    : from === "picked"
      ? "like the line you picked"
      : from === "amount"
        ? `this amount ${times} times before`
        : from === "name"
          ? "named in the narration"
          : "from the bank's words";

const row = { ...trayLine, px: 1, py: 0.75 } as const;

/** Shows the chosen book; a press opens the list of books. One real input per line made a year of lines unusable. */
function BookBox({ name, hint, onOpen, onClear }: { name?: string; hint: string; onOpen: () => void; onClear?: () => void }) {
  return (
    <Stack
      direction="row"
      sx={{ borderRadius: "10px", bgcolor: tokens.soft, overflow: "hidden", ...(name ? null : { bgcolor: "#fff", boxShadow: `inset 0 0 0 1.5px ${tokens.faint}` }) }}
    >
      <ButtonBase
        onClick={onOpen}
        aria-label={name ? `Linked book: ${name}. Change` : hint}
        sx={{ flex: 1, minWidth: 0, minHeight: { xs: 40, sm: 34 }, px: 1.25, justifyContent: "space-between", gap: 1, textAlign: "left" }}
      >
        <Typography noWrap sx={{ minWidth: 0, fontSize: 13.5, fontWeight: name ? 600 : 500, color: name ? "text.primary" : "text.secondary" }}>
          {name ?? hint}
        </Typography>
        {onClear ? null : <KeyboardArrowDown sx={{ fontSize: 18, color: "text.secondary", flexShrink: 0 }} />}
      </ButtonBase>
      {onClear ? (
        <IconButton aria-label="Clear the book for the rest" size="small" onClick={onClear} sx={{ alignSelf: "center", mr: 0.5 }}>
          <Close sx={{ fontSize: 17 }} />
        </IconButton>
      ) : null}
    </Stack>
  );
}

const MissingLine = memo(function MissingLine({
  line,
  book,
  why,
  left,
  locked,
  onTick,
  onOpen,
}: {
  line: BankLine;
  book?: string;
  why?: string;
  left: boolean;
  locked: boolean;
  onTick: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  return (
    <Stack direction="row" alignItems="center" columnGap={0.75} sx={{ ...row, flexWrap: { xs: "wrap", sm: "nowrap" } }}>
      {locked ? null : (
        <Checkbox size="small" sx={{ p: 0.5 }} checked={!left} inputProps={{ "aria-label": "Add this line" }} onChange={() => onTick(line.id)} />
      )}
      <Box sx={{ flex: 1, minWidth: 0, opacity: left ? 0.55 : 1 }}>
        <Typography noWrap title={line.description} sx={{ fontSize: 13.5, fontWeight: 600 }}>
          {line.description || "No narration"}
        </Typography>
        <Typography noWrap sx={{ fontSize: 12, color: "text.secondary" }}>
          {fireDateString(line.date)}
          {why && !left ? `, ${why}` : ""}
        </Typography>
      </Box>
      {locked || left ? null : (
        <Box sx={{ order: { xs: 1, sm: 0 }, width: { xs: "100%", sm: 270 }, mt: { xs: 0.5, sm: 0 }, flexShrink: 0 }}>
          <BookBox name={book} hint="Choose the book" onOpen={() => onOpen(line.id)} />
        </Box>
      )}
      <Typography
        sx={{ ...figure, minWidth: { sm: 116 }, fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", textAlign: "right", color: sideColor(line.type), opacity: left ? 0.55 : 1 }}
      >
        {signed(line.type, line.amount)}
      </Typography>
    </Stack>
  );
});

/** The lines of the bank's statement that are not in the books, each with the book it goes to. */
export function MissingLines({
  lines,
  accountId,
  entries,
  books,
  suggested,
  bookOf,
  links,
  left,
  common,
  locked,
  onLinks,
  onLeft,
  onCommon,
}: {
  lines: BankLine[];
  accountId: string;
  entries: BookEntry[];
  books: EntryBook[];
  suggested: Record<string, Suggestion>;
  /** The book a line goes to now. */
  bookOf: (lineId: string) => EntryBook | null;
  links: Record<string, string>;
  left: Record<string, true>;
  common: string | null;
  locked: boolean;
  onLinks: (change: (now: Record<string, string>) => Record<string, string>) => void;
  onLeft: (change: (now: Record<string, true>) => Record<string, true>) => void;
  onCommon: (id: string | null) => void;
}) {
  /** The line whose book is being chosen; "" for all that have none. */
  const [choosing, setChoosing] = useState<string | null>(null);
  /** Only the lines that had no book when this was pressed; they stay in view once they have one. */
  const [only, setOnly] = useState<Set<string> | null>(null);

  const open = lines.filter((line) => !left[line.id] && !bookOf(line.id)).length;
  const filled = lines.filter((line) => !links[line.id] && suggested[line.id]).length;
  const chosen = lines.filter((line) => !left[line.id]).length;
  const shown = useMemo(() => (only ? lines.filter((line) => only.has(line.id)) : lines), [lines, only]);
  const { count, end } = useRowWindow(shown.length, only ? "open" : "all");

  const tick = useCallback(
    (id: string) =>
      onLeft((now) => {
        const next = { ...now };
        if (next[id]) delete next[id];
        else next[id] = true;
        return next;
      }),
    [onLeft]
  );
  const line = choosing ? lines.find((item) => item.id === choosing) : undefined;
  const usual = useMemo(() => {
    if (choosing === null) return [];
    const type = line?.type ?? "DR";
    return usualBooks(entries, accountId, type).flatMap((id) => books.find((book) => book.id === id) ?? []);
  }, [accountId, books, choosing, entries, line?.type]);

  return (
    <Box>
      <Stack direction="row" alignItems="flex-end" justifyContent="space-between" gap={1}>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: 15 }}>Not in your books</Typography>
          <Typography component="p" sx={{ fontSize: 12.5, lineHeight: 1.4, color: "text.secondary" }}>
            {locked
              ? "This account or year is locked, so nothing can be added."
              : filled
                ? `The book is filled in for ${filled} of ${lines.length}. Check them, then add.`
                : "Choose the book for each line, then add them."}
          </Typography>
        </Box>
        {!locked && (only || (open > 0 && open < lines.length)) ? (
          <Button
            size="small"
            variant="outlined"
            onClick={() => setOnly(only ? null : new Set(lines.filter((item) => !left[item.id] && !bookOf(item.id)).map((item) => item.id)))}
            sx={{ flexShrink: 0, height: 30 }}
          >
            {only ? `Show all ${lines.length}` : `${open} without a book`}
          </Button>
        ) : null}
      </Stack>
      <Box sx={{ ...tray, mt: 0.75 }}>
        {locked ? null : (
          <Stack direction="row" alignItems="center" columnGap={0.75} sx={{ ...row, bgcolor: "transparent", py: "2px", flexWrap: { xs: "wrap", sm: "nowrap" } }}>
            <Checkbox
              size="small"
              sx={{ p: 0.5 }}
              checked={chosen === lines.length}
              indeterminate={chosen > 0 && chosen < lines.length}
              inputProps={{ "aria-label": "Add all lines" }}
              onChange={() => onLeft(() => (chosen === lines.length ? Object.fromEntries(lines.map((item) => [item.id, true as const])) : {}))}
            />
            <Typography sx={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600 }}>
              {chosen === lines.length ? `All ${lines.length} lines` : `${chosen} of ${lines.length} lines`}
            </Typography>
            <Box sx={{ width: { xs: "56%", sm: 270 }, flexShrink: 0 }}>
              <BookBox
                name={books.find((book) => book.id === common)?.name}
                hint={filled ? "One book for the rest" : "One book for all"}
                onOpen={() => setChoosing("")}
                onClear={common ? () => onCommon(null) : undefined}
              />
            </Box>
            <Box sx={{ display: { xs: "none", sm: "block" }, minWidth: 116 }} />
          </Stack>
        )}
        <RowChunks
          rows={shown}
          count={count}
          deps={[bookOf, left, locked, links, suggested, tick]}
          render={(item: BankLine) => (
            <MissingLine
              key={item.id}
              line={item}
              book={bookOf(item.id)?.name}
              why={!links[item.id] && suggested[item.id] ? reason(suggested[item.id]) : undefined}
              left={!!left[item.id]}
              locked={locked}
              onTick={tick}
              onOpen={setChoosing}
            />
          )}
        />
        {end}
      </Box>
      {choosing !== null ? (
        <BookSheet
          title={line ? `Book for ${signed(line.type, line.amount)}` : filled ? "Book for the lines without one" : "Book for all lines"}
          note={line?.description}
          books={books}
          usual={usual}
          usualLabel="Often used with this account"
          chosenId={line ? bookOf(line.id)?.id : common ?? undefined}
          onPick={(book) => {
            if (line) onLinks((now) => ({ ...now, [line.id]: book.id }));
            else onCommon(book.id);
            setChoosing(null);
          }}
          onClose={() => setChoosing(null)}
        />
      ) : null}
    </Box>
  );
}
