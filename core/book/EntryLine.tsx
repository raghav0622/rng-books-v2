"use client";

import { Amount, Box, ButtonBase, Stack, Typography } from "@/components/ui";
import { figure, tokens } from "@/core/theme/theme";
import { currency, fireDateString } from "@/schema-utils";
import { Check } from "@mui/icons-material";
import { type ReactNode, useMemo } from "react";
import { inColour } from "../group/Block";
import { type Colour, bookColour, initials } from "../group/colours";
import { useGroupColours } from "../group/useColours";
import { useFYWatch } from "../state";
import { type BookKind, balanceColor, drCr, fromTo } from "../utils/drcr";
import type { BookEntry } from "../voucher/_schema";

export type OtherBook = { name: string; colour: Colour };
/** The book on the other side of an entry. None for an opening balance, or when that book is gone. */
export type OtherOf = (row: BookEntry) => OtherBook | undefined;

export function useOtherOf(bookId: string): OtherOf {
  const { accounts, ledgers } = useFYWatch();
  const colours = useGroupColours();
  return useMemo(() => {
    const books = new Map<string, OtherBook>();
    [...accounts, ...ledgers].forEach((book) => books.set(book.id, { name: book.name, colour: bookColour(book, colours) }));
    return (row) => (row.secondaryBook ? books.get(row.primaryBook === bookId ? row.secondaryBook : row.primaryBook) : undefined);
  }, [accounts, ledgers, colours, bookId]);
}

/** CR takes a book up, DR down; which of them is its Dr side depends on the book. */
export const sideOf = (row: BookEntry, kind: BookKind) => drCr(row.type === "CR" ? 1 : -1, kind);
export const sideColor = (row: BookEntry) => balanceColor(row.type === "CR" ? 1 : -1);

/** "From Fees", "To Tea", or what the entry says of itself. */
export const EntryName = ({ row, kind, other }: { row: BookEntry; kind: BookKind; other?: OtherBook }) =>
  other ? (
    <>
      {fromTo(sideOf(row, kind))} <b>{other.name}</b>
    </>
  ) : (
    <>{row.particular || `Entry #${row.serial}`}</>
  );

/** What else is known of it; what is its name already is not said again. */
export const entryNotes = (row: BookEntry, other: OtherBook | undefined, partOf?: string) =>
  [other ? row.particular : "", row.reference ? `Ref ${row.reference}` : "", partOf].filter(Boolean).join(" · ");

/**
 * An entry on a phone and in a small window: the other book on the colour of
 * its group, the amount, and what the book stood at after it.
 */
export function EntryLine({
  row,
  kind,
  other,
  partOf,
  selected,
  onSelect,
  onClick,
  children,
}: {
  row: BookEntry;
  kind: BookKind;
  other?: OtherBook;
  /** Of what payment it is a part. */
  partOf?: string;
  selected?: boolean;
  /** Makes the square a button that ticks the entry. */
  onSelect?: () => void;
  onClick?: () => void;
  /** What can be done with it. */
  children?: ReactNode;
}) {
  const square = {
    width: 38,
    height: 38,
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    borderRadius: "12px",
    fontSize: 14.5,
    fontWeight: 700,
    fontStretch: "85%",
    lineHeight: 1,
    ...(selected ? { bgcolor: tokens.earth, color: "#fff" } : { bgcolor: "var(--c)", color: "var(--on)" }),
  } as const;
  const face = selected ? <Check sx={{ fontSize: 20 }} /> : initials(other?.name ?? (row.particular || "#"));
  const notes = entryNotes(row, other, partOf);
  return (
    <Stack
      data-entry-row
      tabIndex={0}
      aria-label={`Entry ${row.serial}, ${currency(row.amount).trim()}`}
      direction="row"
      alignItems="center"
      gap={1}
      style={inColour(other?.colour)}
      onClick={onClick}
      sx={{
        position: "relative",
        minHeight: 52,
        py: 0.6,
        pl: 0.5,
        borderRadius: "14px",
        bgcolor: selected ? tokens.glow : undefined,
        // The line between two starts where their words do.
        "& + &::before": { content: '""', position: "absolute", top: 0, left: 50, right: 0, height: "1px", bgcolor: tokens.line },
        "@media (hover: hover)": { "&:hover": { bgcolor: tokens.pale } },
      }}
    >
      {onSelect ? (
        <ButtonBase
          aria-label={`Select entry ${row.serial}`}
          aria-pressed={!!selected}
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
          sx={square}
        >
          {face}
        </ButtonBase>
      ) : (
        <Box aria-hidden sx={square}>{face}</Box>
      )}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography noWrap sx={{ fontSize: 14.5, lineHeight: 1.3, "& b": { fontWeight: 650 } }}>
          <EntryName row={row} kind={kind} other={other} />
        </Typography>
        {/* Of what payment it is a part would be cut off beside the balance. */}
        <Typography noWrap={!partOf} sx={{ fontSize: 12.5, lineHeight: 1.3, color: "text.secondary" }}>
          #{row.serial} · {fireDateString(row.date)}
          {notes ? ` · ${notes}` : ""}
        </Typography>
      </Box>
      <Box sx={{ ...figure, flexShrink: 0, textAlign: "right" }}>
        <Typography component="div" noWrap sx={{ font: "inherit", fontStretch: "inherit", fontSize: 16, lineHeight: 1.25, color: sideColor(row) }}>
          <Amount value={row.amount} />
        </Typography>
        <Typography component="div" noWrap sx={{ fontSize: 12.5, fontWeight: 500, lineHeight: 1.3, color: "text.secondary" }}>
          <Amount value={row.nextBalance} dc={drCr(row.nextBalance, kind)} />
        </Typography>
      </Box>
      {children ? (
        <Box onClick={(event) => event.stopPropagation()} sx={{ flexShrink: 0, display: "flex", ml: -1 }}>
          {children}
        </Box>
      ) : null}
    </Stack>
  );
}
