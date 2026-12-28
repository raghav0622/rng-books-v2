"use client";

import { Amount, Box, Typography } from "@/components/ui";
import { EntryName, entryNotes, sideColor, useOtherOf } from "@/core/book/EntryLine";
import { figure, tokens } from "@/core/theme/theme";
import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { drCr, kindOfRecord } from "../../utils/drcr";
import type { EntryForm } from "./useEntryForm";

/** What was entered in the book last: whether this one is there already, and that the one before went in. */
export function LastEntries({ form }: { form: EntryForm }) {
  const { book, bookLines, saved } = form;
  const otherOf = useOtherOf(book?.id ?? "");
  if (!book || !bookLines.length) return null;
  const kind = kindOfRecord(book.recordType);
  const newest = saved ? Math.max(...bookLines.map((row) => row.serial)) : null;
  return (
    <Box component="section" aria-label={`Last entries in ${book.name}`} sx={{ flex: "1 1 0", minHeight: 0, display: "flex", flexDirection: "column" }}>
      <Typography component="h3" sx={{ pb: 0.5, fontSize: 13.5, fontWeight: 600, color: "text.secondary" }}>Last in {book.name}</Typography>
      <Box sx={{ flex: "1 1 0", minHeight: 0, overflowY: "auto", mx: -1 }}>
        {bookLines.slice(-25).reverse().map((row) => {
          const other = otherOf(row);
          const notes = entryNotes(row, other);
          return (
            <Box
              key={row.id}
              sx={{ display: "grid", gridTemplateColumns: "48px minmax(0, 1fr) auto 112px", columnGap: 1, alignItems: "baseline", px: 1, py: "5px", borderRadius: "9px", fontSize: 13.5, lineHeight: 1.35, bgcolor: row.serial === newest ? tokens.glow : undefined }}
            >
              <Box component="span" sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>{dayjs(fireDate(row.date)).format("D MMM")}</Box>
              <Typography component="span" noWrap sx={{ fontSize: "inherit", lineHeight: "inherit", "& b": { fontWeight: 600 } }}>
                <EntryName row={row} kind={kind} other={other} />
                {notes ? <Box component="span" sx={{ color: "text.secondary" }}> · {notes}</Box> : null}
              </Typography>
              <Box component="span" sx={{ ...figure, fontSize: 14, color: sideColor(row), textAlign: "right", whiteSpace: "nowrap" }}><Amount value={row.amount} /></Box>
              <Box component="span" sx={{ color: "text.secondary", textAlign: "right", whiteSpace: "nowrap", fontStretch: "90%" }}><Amount value={row.nextBalance} dc={drCr(row.nextBalance, kind)} /></Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
