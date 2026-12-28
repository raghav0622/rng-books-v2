"use client";

import { Block, BlockHead, ChipText, chip, chipWords, chips, inColour } from "@/core/group/Block";
import { bookColour } from "@/core/group/colours";
import { type Load, FIXED_SPACE } from "@/core/group/measure";
import { useGroupColours } from "@/core/group/useColours";
import { Wall, useRoom } from "@/core/group/Wall";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { rowMatches } from "@/core/keyboard/ListFilter";
import { useFYWatch } from "@/core/state";
import { drCr, kindOfRecord } from "@/core/utils/drcr";
import { alphabetical } from "@/core/utils/sortOrder";
import { Add, Close, Search } from "@mui/icons-material";
import { Button, DialogTitle, InputBase } from "@mui/material";
import { Box, ButtonBase, CloseButton, Dialog, IconButton, Stack, Typography } from "@/components/ui";
import { tokens, typeBox } from "@/core/theme/theme";
import { useMemo, useRef, useState } from "react";
import { BookKind, NewBook } from "./NewBook";
import type { EntryBook } from "./useEntryForm";

type Shelf = { load: Load & { name: string }; books: EntryBook[] };

/** How well a name answers what was typed: it begins with it, a word in it does, or it is only somewhere in it. */
const rank = (name: string, text: string) => {
  const at = (" " + name.toLowerCase()).indexOf(" " + text);
  return at === 0 ? 0 : at > 0 ? 1 : 2;
};

const words = { px: "4px", pb: "5px", fontSize: 13.5, fontWeight: 600, lineHeight: 1.3, color: "text.secondary" } as const;

/**
 * Pick a book on a phone: the usual ones first, then all of them in the blocks
 * of their groups, and a search box. A book that is missing can be made here,
 * without leaving the entry.
 */
export function BookSheet({
  title,
  note,
  books,
  usual = [],
  usualLabel,
  chosenId,
  onPick,
  onClose,
}: {
  title: string;
  /** What the book is for, such as the bank's narration. */
  note?: string;
  books: EntryBook[];
  usual?: EntryBook[];
  usualLabel?: string;
  chosenId?: string;
  onPick: (book: EntryBook) => void;
  onClose: () => void;
}) {
  const fy = useFYWatch();
  const colours = useGroupColours();
  const hasKeyboard = useHasKeyboard();
  const { ref, width } = useRoom();
  const paper = useRef<HTMLDivElement>(null);
  /** Its height once a search begins: with fewer books in it the box must not move away under the finger. */
  const [height, setHeight] = useState<number>();
  const [text, setText] = useState("");
  const [making, setMaking] = useState<{ kind: BookKind; key: number } | null>(null);
  const names = useMemo(() => new Map((fy.groups ?? []).map((group) => [group.id, group.name])), [fy.groups]);
  const typed = text.trim().toLowerCase();
  const searching = !!typed;
  const found = searching
    ? books.filter((book) => rowMatches(text, book.name, names.get(book.group ?? ""))).sort((a, b) => rank(a.name, typed) - rank(b.name, typed))
    : books;
  const make = (kind: BookKind) => setMaking((prev) => ({ kind, key: (prev?.key ?? 0) + 1 }));

  /** Every group with books in it, those of the accounts first. */
  const shelves = useMemo(() => {
    const of = (own: EntryBook[], kind: string): Shelf[] => {
      const groups = alphabetical(Array.from(new Set(own.map((book) => book.group ?? ""))).map((id) => ({ id, name: names.get(id) ?? "" })));
      // Those without a group come last.
      return [...groups.filter(({ name }) => name), ...groups.filter(({ name }) => !name)].map(({ id, name }) => {
        const inside = own.filter((book) => (book.group ?? "") === id);
        return {
          books: inside,
          load: {
            id: kind + id,
            name: (name || `${kind === "account" ? "Accounts" : "Ledgers"} without a group`) + FIXED_SPACE + inside.length,
            cards: inside.map(({ name: book, balance, recordType }) => ({ name: book, value: balance, dc: balance ? drCr(balance, kindOfRecord(recordType)) : undefined })),
          },
        };
      });
    };
    const accounts = books.filter((book) => book.recordType === "account-book");
    return [...of(accounts, "account"), ...of(books.filter((book) => book.recordType !== "account-book"), "ledger")];
  }, [books, names]);
  const loads = useMemo(() => shelves.map(({ load }) => load), [shelves]);

  const card = (book: EntryBook, own: boolean, first = false) => (
    <ButtonBase
      key={book.id}
      aria-current={book.id === chosenId || undefined}
      onClick={() => onPick(book)}
      style={own ? inColour(bookColour(book, colours)) : undefined}
      sx={{
        ...chip,
        ...chipWords,
        minHeight: 44,
        ...(own ? { bgcolor: "var(--c)" } : null),
        ...(book.id === chosenId ? { boxShadow: `inset 0 0 0 2px ${tokens.inkSoft}` } : first ? { boxShadow: `inset 0 0 0 1.5px ${tokens.faint}` } : null),
      }}
    >
      <ChipText name={book.name} value={book.balance} dc={book.balance ? drCr(book.balance, kindOfRecord(book.recordType)) : undefined} />
    </ButtonBase>
  );

  return (
    // On a phone the search box waits for a tap: the keyboard would hide half of the list.
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" TransitionProps={{}} PaperProps={{ ref: paper, style: height ? { height } : undefined }}>
      <DialogTitle sx={{ pb: { xs: "8px", sm: "10px" } }}>
        {title}
        <CloseButton tip="" onClick={onClose} />
      </DialogTitle>
      <Box sx={{ px: { xs: "14px", sm: 3 }, pb: "10px", flexShrink: 0 }}>
        {note ? <Typography sx={{ pb: 0.75, fontSize: 13, color: "text.secondary", overflowWrap: "anywhere" }}>{note}</Typography> : null}
        <Stack direction="row" alignItems="center" gap={1} sx={{ ...typeBox, borderRadius: "14px", px: 1.5, height: 46 }}>
          <Search sx={{ fontSize: 20, color: "text.secondary" }} />
          <InputBase
            autoFocus={hasKeyboard}
            value={text}
            onChange={(event) => {
              if (window.matchMedia("(max-width: 599.95px)").matches) setHeight((now) => now ?? paper.current?.offsetHeight);
              setText(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (searching && found[0]) onPick(found[0]);
            }}
            placeholder="Search by name or group"
            inputProps={{ "aria-label": "Search books", enterKeyHint: "search", autoCorrect: "off" }}
            sx={{ flex: 1 }}
          />
          {text ? (
            <IconButton aria-label="Clear search" size="small" onClick={() => setText("")} sx={{ mr: -0.75 }}>
              <Close sx={{ fontSize: 20 }} />
            </IconButton>
          ) : null}
        </Stack>
      </Box>
      <Box sx={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", px: { xs: "8px", sm: 3 }, pb: { xs: "12px", sm: 3 } }}>
        <Stack ref={ref} gap="10px">
          {!searching && usual.length ? (
            <Box component="section" aria-label={usualLabel ?? "Used often"}>
              <Typography component="h3" sx={words}>{usualLabel ?? "Used often"}</Typography>
              <Box sx={{ ...chips, gap: "5px" }}>{usual.map((book) => card(book, true))}</Box>
            </Box>
          ) : null}
          {searching && found.length ? (
            <Box component="section" aria-label="Found" sx={{ ...chips, gap: "5px" }}>{found.map((book, at) => card(book, true, hasKeyboard && !at))}</Box>
          ) : null}
          {searching ? null : (
            <Wall loads={loads} width={width}>
              {(index) => {
                const { load, books: own } = shelves[index];
                return (
                  <Block colour={bookColour(own[0], colours)} aria-label={load.name}>
                    <BlockHead name={<>{load.name.slice(0, load.name.lastIndexOf(FIXED_SPACE) + 1)}<Box component="span" sx={{ fontWeight: 500, opacity: 0.6 }}>{own.length}</Box></>} />
                    <Box sx={chips}>{own.map((book) => card(book, false))}</Box>
                  </Block>
                );
              }}
            </Wall>
          )}
          {found.length ? null : (
            <Typography sx={{ px: "4px", pt: 1, color: "text.secondary" }}>
              {searching ? `No book called “${text.trim()}”. Make it here:` : "No books yet. Make the first one here:"}
            </Typography>
          )}
          <Stack direction="row" gap="6px">
            <Button variant="outlined" startIcon={<Add />} onClick={() => make("ledger")} sx={{ flex: 1 }}>
              New ledger
            </Button>
            <Button variant="outlined" startIcon={<Add />} onClick={() => make("account")} sx={{ flex: 1 }}>
              New account
            </Button>
          </Stack>
        </Stack>
      </Box>
      {making ? <NewBook key={making.key} kind={making.kind} name={found.length ? "" : text.trim()} onCreated={onPick} /> : null}
    </Dialog>
  );
}
