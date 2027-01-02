"use client";

import { Box, ButtonBase, Typography } from "@/components/ui";
import { currency } from "@/schema-utils";
import { useMemo } from "react";
import { Block, BlockHead, ChipText, chip, chipWords, chips } from "../group/Block";
import type { Colour } from "../group/colours";
import { PAD, type Load } from "../group/measure";
import { Wall, useRoom } from "../group/Wall";
import { useRouter } from "../navigation/useRouter";
import { CLOSING, groupFinder, summarySides, type SummaryInput } from "../report-pdf/bookSummary";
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

type Part = { head?: Line; lines: Line[] };
/** The groups with their books, and last what is in no group: that and the balances need no name. */
function partsOf(lines: Line[]): Part[] {
  const groups: Part[] = [];
  const loose: Line[] = [];
  lines.forEach((line) => {
    if (line.level === "group") groups.push({ head: line, lines: [] });
    else if (line.level === "item") groups[groups.length - 1].lines.push(line);
    else loose.push(line);
  });
  return loose.length ? [...groups, { lines: loose }] : groups;
}

const loadOf = ({ head, lines }: Part): Load => ({ id: head?.group ?? "loose", name: head?.name, value: head?.balance, cards: lines.map((line) => ({ name: line.name, value: line.balance })) });

/** What went through a book, by the book on the other side and its group: Dr on the left, Cr on the right, both of one sum. */
export function BookSummary({ colour, sideColors, ...input }: SummaryInput & { colour: Colour; /** Of the amounts on the Dr side and on the Cr side. */ sideColors: [string, string] }) {
  const { bookId, kind, entries, opening, closing, names } = input;
  const { ref, width } = useRoom();
  const fy = useFYWatch();
  const groupOf = useMemo(() => groupFinder([...fy.accounts, ...fy.ledgers], fy.groups), [fy.accounts, fy.ledgers, fy.groups]);
  const sides = useMemo(() => summarySides({ bookId, kind, entries, opening, closing, names, groupOf, asCards: true }), [bookId, kind, entries, opening, closing, names, groupOf]);
  const both = useMemo(
    () => [
      { name: "Dr", value: sides.leftTotal, parts: partsOf(sides.left) },
      { name: "Cr", value: sides.rightTotal, parts: partsOf(sides.right) },
    ],
    [sides]
  );
  const loads = useMemo(() => both.map(({ parts, ...head }): Load & { parts: Load[] } => ({ ...head, parts: parts.map(loadOf) })), [both]);
  const apart = Math.abs(sides.leftTotal - sides.rightTotal);

  return (
    <Box ref={ref} component="section" aria-label="Summary by book">
      <Wall loads={loads} width={width}>
        {(index, own) => (
          <Block colour={colour}>
            <BlockHead name={both[index].name} value={both[index].value} />
            <Wall inner loads={loads[index].parts} width={own - 2 * PAD.block[1]}>
              {(at) => {
                const { head, lines } = both[index].parts[at];
                const cards = (
                  <Box sx={chips}>
                    {lines.map((line) => (
                      // The closing balance is there only to make both sides equal.
                      <BookCard key={(line.book ?? "") + line.name} line={line} color={line.name === CLOSING ? "text.primary" : sideColors[index]} />
                    ))}
                  </Box>
                );
                return head ? (
                  <Block inner aria-label={head.name}>
                    <BlockHead inner name={head.name} value={head.balance} />
                    {cards}
                  </Block>
                ) : (
                  cards
                );
              }}
            </Wall>
          </Block>
        )}
      </Wall>
      {apart > 0.005 ? (
        <Typography color="error.main" sx={{ px: 0.75, pt: 0.75, fontSize: 13 }}>
          Dr and Cr totals differ by {currency(apart)}. Open Check books to find the entry.
        </Typography>
      ) : null}
    </Box>
  );
}
