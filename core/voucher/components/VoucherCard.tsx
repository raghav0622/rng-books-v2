"use client";

import { Amount, Box, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { figure } from "@/core/theme/theme";
import { currency, fireDateString } from "@/schema-utils";
import { Link as MuiLink } from "@mui/material";
import type { ReactNode } from "react";
import { chip } from "../../group/Block";
import { balanceColor } from "../../utils/drcr";
import type { Voucher } from "../_schema";
import { entryTone, sidesOf } from "../dayBook";

const KIND = { simple: "", open: "Opening balance", close: "Closing balance", carry: "Carried forward" } as const;

export type BookLink = { name: string; href: string };

const Word = ({ children }: { children: string }) => (
  <Box component="span" sx={{ flexShrink: 0, fontWeight: 450, color: "text.secondary" }}>{children}</Box>
);

/**
 * A book of an entry that stands by itself, as a journal writes it: first the
 * one debited, under it and a little further in "To" and the one credited.
 */
export function JournalBook({
  dc,
  name,
  href,
  named,
}: {
  /** None when it is the only one. */
  dc?: "Dr" | "Cr";
  name: string;
  /** The name opens its book. */
  href?: string;
  /** Says Dr behind the name, where no amount beside it does. */
  named?: boolean;
}) {
  return (
    <Typography noWrap title={name} sx={{ display: "flex", columnGap: "4px", minWidth: 0, pl: dc === "Cr" ? "9px" : 0, fontSize: 14.5, fontWeight: 650, lineHeight: 1.32 }}>
      {dc === "Cr" ? <Word>To </Word> : null}
      <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
        {href ? <MuiLink component={Link} href={href} underline="hover" color="inherit">{name}</MuiLink> : name}
      </Box>
      {named && dc === "Dr" ? <Word> Dr</Word> : null}
    </Typography>
  );
}

/**
 * An entry by itself, outside of a book: both its books, the amount and when
 * it was. Green came in, red went out; what only moved between two of the same
 * kind is neither.
 */
export function VoucherCard({
  row,
  bookOf,
  note,
  narrow,
  links,
  noKind,
  children,
}: {
  row: Voucher;
  bookOf: (id: string, type: string) => BookLink;
  /** What else is said of it. */
  note?: string;
  /** Two of them fit beside each other on a phone. */
  narrow?: boolean;
  /** The names open their books; without a mouse a tap anywhere edits the entry. */
  links?: boolean;
  /** Its heading says already what it is. */
  noKind?: boolean;
  /** What can be done with it. */
  children?: ReactNode;
}) {
  const { debit, credit } = sidesOf(row);
  const sides = ([["Dr", debit], ["Cr", credit]] as const).flatMap(([dc, side]) => (side ? [{ dc, ...bookOf(side.id, side.type) }] : []));
  const only = sides.length === 1 ? sides[0] : undefined;
  const tone = entryTone(row);
  const kind = noKind ? "" : KIND[row.transacionCategory];
  const says = row.particular && !(row.transacionCategory === "open" && /^opening balance$/i.test(row.particular.trim())) ? row.particular : "";
  const foot = [noKind ? "" : fireDateString(row.date), kind, says, row.reference ? `Ref ${row.reference}` : "", note].filter(Boolean).join(" · ");
  const amount = (
    <Typography component="div" noWrap sx={{ ...figure, fontSize: 16, lineHeight: 1.3, color: tone ? balanceColor(tone) : undefined }}>
      <Amount value={row.amount} dc={only?.dc} />
    </Typography>
  );
  const words = sides.map(({ dc, name, href }) => <JournalBook key={dc} dc={only ? undefined : dc} name={name} href={links ? href : undefined} named />);
  const last = foot ? (
    <Typography title={foot} sx={{ fontSize: 12.5, lineHeight: 1.32, color: "text.secondary", overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflowWrap: "anywhere" }}>
      {foot}
    </Typography>
  ) : null;
  return (
    <Box
      data-entry-row
      tabIndex={0}
      aria-label={`Entry on ${fireDateString(row.date)}, ${currency(row.amount).trim()}`}
      sx={{ ...chip, flex: narrow ? "1 1 156px" : "1 1 250px", p: narrow ? "7px 10px 8px" : "7px 6px 8px 11px", ...(narrow ? {} : { display: "flex", gap: 1 }) }}
    >
      {narrow ? (
        <>
          {words}
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            {amount}
            <Box sx={{ display: "flex", my: "-12px", mr: "-10px" }}>{children}</Box>
          </Box>
          {last}
        </>
      ) : (
        <>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {words}
            {last}
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end", justifyContent: "space-between" }}>
            <Box sx={{ pr: "5px" }}>{amount}</Box>
            <Box sx={{ display: "flex" }}>{children}</Box>
          </Box>
        </>
      )}
    </Box>
  );
}
