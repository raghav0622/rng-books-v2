"use client";

import { usePhoneLayout } from "@/components/LongList";
import { Box } from "@/components/ui";
import { Button } from "@mui/material";
import { ReactNode, useState } from "react";
import { cardLines, fitIn } from "./cardLines";
import { GAP } from "./measure";
import { useRoom } from "./Wall";

/** A small card and how wide it is by itself. */
export type FlowCard = { id: string; width: number; card: ReactNode };

/**
 * Small cards beside each other, each about as wide as its words, every line of
 * them full. On a phone a long list starts with its first lines, until all of
 * them (`of` what) are asked for.
 */
export function CardFlow({ cards, of, first = 3 }: { cards: FlowCard[]; of?: string; first?: number }) {
  const phone = usePhoneLayout();
  const [open, setOpen] = useState(false);
  const { ref, width } = useRoom();
  const some = of && phone ? fitIn(cards.map((card) => card.width), width, GAP.cards, first) : cards.length;
  // A button for one or two more would take as much room as they do.
  const long = cards.length - some > 2;
  const shown = long && !open ? cards.slice(0, some) : cards;
  let from = 0;
  return (
    <>
      <Box ref={ref} sx={{ display: "grid", gap: `${GAP.cards}px` }}>
        {(width ? cardLines(shown.map((card) => card.width), width, GAP.cards) : []).map((count) => {
          const line = shown.slice(from, (from += count));
          return (
            <Box key={line[0].id} sx={{ display: "flex", gap: `${GAP.cards}px`, minWidth: 0, "& > *": { display: "flex", minWidth: 0 }, "& > * > *": { flex: 1, minWidth: 0 } }}>
              {line.map(({ id, width: own, card }) => <Box key={id} style={{ flex: `${own} 1 ${own}px` }}>{card}</Box>)}
            </Box>
          );
        })}
      </Box>
      {long ? (
        <Button size="small" onClick={() => setOpen(!open)} sx={{ mt: `${GAP.cards}px`, bgcolor: "rgba(255,255,255,.6)" }}>
          {open ? "Show fewer" : `Show all ${cards.length} ${of}`}
        </Button>
      ) : null}
    </>
  );
}
