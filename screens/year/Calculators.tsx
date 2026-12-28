"use client";

import { PageHeader } from "@/components/PageHeader";
import { Box, ButtonBase, Typography } from "@/components/ui";
import { useCopy } from "@/core/book/BookDetails";
import { masonry } from "@/core/book/masonry";
import { CalculatorDialog } from "@/core/calculators/CalculatorDialog";
import { CALCULATORS } from "@/core/calculators/list";
import { lastAnswers, PlaceContext } from "@/core/calculators/parts";
import { useRoom } from "@/core/group/Wall";
import { pageRoom } from "@/core/layout/constants";
import { figure, tokens } from "@/core/theme/theme";
import { useMediaQuery } from "@mui/material";
import { useMemo, useState } from "react";

const GAP = 6;
/** So wide a calculator is at least: the boxes for a finger are larger. */
const LEAST = { mouse: 262, finger: 340 };
const [FIRST, ...OTHERS] = CALCULATORS;

/** One of them open on the page, ready to type in. */
function Open({ one: { id, name, icon, Part }, copy }: { one: (typeof CALCULATORS)[number]; copy: (text: string, what: string) => void }) {
  return (
    <PlaceContext.Provider value={{ id, name, icon, copy }}>
      <Part />
    </PlaceContext.Provider>
  );
}

/** A phone: the calculator itself, and a card for each of the others with what it said last. A tap opens it from below. */
function Cards({ copy }: { copy: (text: string, what: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const last = lastAnswers();
  return (
    <Box sx={{ display: "grid", gap: `${GAP}px` }}>
      <Open one={FIRST} copy={copy} />
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: "4px", "& > :last-child:nth-of-type(odd)": { gridColumn: "span 2" } }}>
        {OTHERS.map(({ id, name, hint, icon }) => (
          <ButtonBase key={id} onClick={() => setOpen(id)} sx={{ minHeight: 52, px: 1.25, py: 0.75, gap: 1, justifyContent: "flex-start", textAlign: "left", borderRadius: "14px", bgcolor: tokens.soft, "&:hover": { bgcolor: tokens.softOver }, "& > svg": { flexShrink: 0, fontSize: 22, color: "text.secondary" } }}>
            {icon}
            <Box component="span" sx={{ minWidth: 0 }}>
              <Typography component="span" noWrap sx={{ display: "block", fontSize: 14.5, fontWeight: 650, lineHeight: 1.25 }}>{name}</Typography>
              <Typography component="span" noWrap sx={{ display: "block", fontSize: 13, lineHeight: 1.3, ...(last[id] ? figure : { color: "text.secondary" }) }}>{last[id] ?? hint}</Typography>
            </Box>
          </ButtonBase>
        ))}
      </Box>
      {open ? <CalculatorDialog id={open} onClose={() => setOpen(null)} /> : null}
    </Box>
  );
}

/** All of them open, as many beside each other as there is room for. */
function Grid({ columns, copy }: { columns: number; copy: (text: string, what: string) => void }) {
  // Each stays in its column: a card that grows must not send the others about.
  const shared = useMemo(() => masonry(CALCULATORS, columns, (one) => one.height + GAP), [columns]);
  return (
    <Box sx={{ display: "flex", gap: `${GAP}px` }}>
      {shared.map((cards, index) => (
        // The last of each column reaches down to where the longest column ends.
        <Box key={index} sx={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: `${GAP}px`, "&& > *": { flex: "0 0 auto" }, "&& > :last-child": { flexGrow: 1 } }}>
          {cards.map((one) => <Open key={one.id} one={one} copy={copy} />)}
        </Box>
      ))}
    </Box>
  );
}

export default function Calculators() {
  const finger = useMediaQuery("(pointer: coarse)", { noSsr: true });
  const { ref, width } = useRoom();
  const columns = Math.floor((width + GAP) / ((finger ? LEAST.finger : LEAST.mouse) + GAP));
  const { copy, snackbar } = useCopy();
  const say = (text: string, what: string) => void copy(text, what);
  return (
    <Box sx={pageRoom}>
      <PageHeader title="Calculators" />
      <Box ref={ref}>{!width ? null : columns > 1 ? <Grid columns={columns} copy={say} /> : <Cards copy={say} />}</Box>
      {snackbar}
    </Box>
  );
}
