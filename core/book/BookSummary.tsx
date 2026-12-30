"use client";

import { Box, ButtonBase, Typography } from "@/components/ui";
import { currency } from "@/schema-utils";
import { useMemo } from "react";
import { Block, BlockHead, ChipText, chip, chipWords, chips } from "../group/Block";
import type { Colour } from "../group/colours";
import { Wall, useRoom } from "../group/Wall";
import { useRouter } from "../navigation/useRouter";
import { CLOSING, summarySides, type SummaryInput } from "../report-pdf/bookSummary";
import type { Line } from "../report-pdf/statementLines";
import { useStatementPreview } from "../report/StatementPreview";
import { useFYWatch } from "../state";

function BookCard({ line, color }: { line: Line; color: string }) {
  const fy = useFYWatch();
  const openPreview = useStatementPreview();
  const router = useRouter();
  const words = <ChipText name={line.name} value={line.balance} />;
  const look = { ...chip, ...chipWords, "& > :last-of-type": { color } } as const;
  if (!line.book) return <Box sx={{ ...look, "&:active": undefined, "@media (hover: hover)": undefined }}>{words}</Box>;
  const account = fy.accounts.some((book) => book.id === line.book);
  return (
    <ButtonBase
      onClick={(event) => {
        if (event.shiftKey || !openPreview) router.push(`/company/${fy.id}/${account ? "account" : "ledger"}/${line.book}`);
        else openPreview({ type: "book", id: line.book!, recordType: account ? "account-book" : "ledger-book" });
      }}
      sx={look}
    >
      {words}
    </ButtonBase>
  );
}

/** What went through a book, by the book on the other side: Cr on the left, Dr on the right, both of one sum. */
export function BookSummary({ colour, sideColors, ...input }: SummaryInput & { colour: Colour; /** Of the amounts on the Cr side and on the Dr side. */ sideColors: [cr: string, dr: string] }) {
  const { bookId, kind, entries, opening, closing, names } = input;
  const { ref, width } = useRoom();
  const sides = useMemo(() => summarySides({ bookId, kind, entries, opening, closing, names, asCards: true }), [bookId, kind, entries, opening, closing, names]);
  const both = useMemo(
    () => [
      { name: "Cr", value: sides.leftTotal, lines: sides.left },
      { name: "Dr", value: sides.rightTotal, lines: sides.right },
    ],
    [sides]
  );
  const loads = useMemo(() => both.map(({ lines, ...head }) => ({ ...head, cards: lines.map((line) => ({ name: line.name, value: line.balance })) })), [both]);
  const apart = Math.abs(sides.leftTotal - sides.rightTotal);

  return (
    <Box ref={ref} component="section" aria-label="Summary by book">
      <Wall loads={loads} width={width}>
        {(index) => (
          <Block colour={colour}>
            <BlockHead name={both[index].name} value={both[index].value} />
            <Box sx={chips}>
              {both[index].lines.map((line) => (
                // The closing balance is there only to make both sides equal.
                <BookCard key={(line.book ?? "") + line.name} line={line} color={line.name === CLOSING ? "text.primary" : sideColors[index]} />
              ))}
            </Box>
          </Block>
        )}
      </Wall>
      {apart > 0.005 ? (
        <Typography color="error.main" sx={{ px: 0.75, pt: 0.75, fontSize: 13 }}>
          Cr and Dr totals differ by {currency(apart)}. Open Check books to find the entry.
        </Typography>
      ) : null}
    </Box>
  );
}
