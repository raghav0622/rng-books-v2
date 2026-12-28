"use client";

import { RowChunks, useRowWindow } from "@/components/LongList";
import { Box } from "@/components/ui";
import type { ReactNode } from "react";
import { Block, BlockTitle } from "../../group/Block";
import { GAP } from "../../group/measure";

/** Months with fewer entries than this are shown together (see daySections): a heading for one or two cards is wasted room. */
export const FEW_IN_A_MONTH = 3;
/** So many are drawn at a time (see RowChunks): a part keeps its own while more of it comes. */
const STEP = 50;

export type EntrySection<Row> = {
  title: string;
  rows: Row[];
  /** Said after how many there are. */
  sum?: ReactNode;
  /** Only its heading is there, until it is pressed. */
  folded?: boolean;
  onFold?: () => void;
};

/**
 * A long list of entries as cards, each part of it a block of its own. It is
 * drawn as far as it is scrolled. `reset` (sort, filter) starts again from the
 * top; `deps` must name everything `children` uses besides the entry.
 */
export function EntryBlocks<Row>({ sections, reset, deps, children }: { sections: EntrySection<Row>[]; reset: string; deps: unknown[]; children: (row: Row, title: string) => ReactNode }) {
  const { count, end } = useRowWindow(sections.reduce((sum, section) => sum + (section.folded ? 0 : section.rows.length), 0), reset);
  let left = count;
  const shown = sections.flatMap((section) => {
    if (section.folded) return [{ ...section, drawn: 0 }];
    const drawn = Math.min(left, section.rows.length);
    left -= drawn;
    return drawn > 0 ? [{ ...section, drawn }] : [];
  });
  return (
    <Box sx={{ display: "grid", gap: `${GAP.blocks}px` }}>
      {shown.map(({ title, rows, sum, folded, onFold, drawn }) => (
        <Block key={title} aria-label={title || "Entries"}>
          {title ? (
            <BlockTitle open={!folded} onClick={onFold} end={<>{rows.length} {rows.length === 1 ? "entry" : "entries"}{sum ? <>, {sum}</> : null}</>}>
              {title}
            </BlockTitle>
          ) : null}
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: `${GAP.cards}px` }}>
            <RowChunks rows={rows.slice(0, drawn)} count={Math.ceil(drawn / STEP) * STEP} deps={[...deps, title]} render={(row: Row) => children(row, title)} />
          </Box>
        </Block>
      ))}
      {end}
    </Box>
  );
}
