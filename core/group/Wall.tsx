"use client";

import { Box, Typography } from "@/components/ui";
import { usePhoneLayout } from "@/components/LongList";
import { type ReactNode, useLayoutEffect, useMemo, useState } from "react";
import { type Load, GAP, blockHeight } from "./measure";
import { type HeightAt, packLines, shareWidth } from "./pack";

let lastWidth = 0;

/** Width of an element, in whole pixels. It starts with what was measured last, so a page opens in its final shape. */
export function useRoom() {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(lastWidth);
  useLayoutEffect(() => {
    if (!node) return;
    const measure = () => setWidth((lastWidth = Math.floor(node.getBoundingClientRect().width)));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [node]);
  return { ref: setNode, width };
}

/** Draws the block with this number; it is told its width, for a wall inside it. */
type Draw = (index: number, width: number) => ReactNode;

/**
 * What has these heights, beside each other with no room left empty: each as
 * wide as what is in it asks for, every line full and of one height.
 */
export function InLines({ heights, ids, width, gap, children }: { heights: HeightAt[]; ids: (string | undefined)[]; width: number; gap: number; children: Draw }) {
  const widths = useMemo(() => (width ? packLines(heights, width, gap).flatMap((line) => line.widths) : []), [heights, width, gap]);
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: `${gap}px`, "& > *": { minWidth: 0, maxWidth: "100%", display: "flex" } }}>
      {widths.map((own, index) => (
        <Box key={ids[index] ?? index} style={{ flex: `${own} 0 ${own}px` }}>{children(index, own)}</Box>
      ))}
    </Box>
  );
}

/** Blocks beside each other. */
export function Wall({ loads, width, inner, children }: { loads: Load[]; width: number; /** Of blocks inside a block. */ inner?: boolean; children: Draw }) {
  const phone = usePhoneLayout();
  const heights = useMemo(() => loads.map((load) => blockHeight(load, phone, inner)), [loads, phone, inner]);
  return <InLines heights={heights} ids={loads.map((load) => load.id)} width={width} gap={inner ? GAP.cards : GAP.blocks}>{children}</InLines>;
}

export type WallSide = { title: string; dc?: "Dr" | "Cr"; loads: Load[]; draw: Draw };
const BETWEEN = 12;

/**
 * Two walls that belong together. On a wide screen they are beside each other
 * and share the width so that both end at about the same height; on a phone
 * one is below the other, and each has all of it.
 */
export function TwoWalls({ left, right }: { left: WallSide; right: WallSide }) {
  const phone = usePhoneLayout();
  const { ref, width } = useRoom();
  const room = width - BETWEEN;
  const share = useMemo(() => {
    if (phone || !width) return 1;
    const [a, b] = [left.loads, right.loads].map((loads) => loads.map((load) => blockHeight(load, false)));
    return shareWidth(a, b, room, GAP.blocks);
  }, [left.loads, right.loads, room, width, phone]);
  const own = Math.round(room * share);
  const widths = phone ? [width, width] : [own, room - own];
  return (
    <Box ref={ref} sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, alignItems: { md: "flex-start" }, gap: { xs: 1, md: `${BETWEEN}px` } }}>
      {[left, right].map(({ title, dc, loads, draw }, side) => (
        <Box key={side} component="section" aria-label={title} sx={{ minWidth: 0, flexShrink: 0 }} style={{ width: widths[side] || undefined }}>
          <Typography component="h3" sx={{ pl: 0.75, pb: 0.5, fontSize: { xs: 13.5, md: 14 }, fontWeight: 600, lineHeight: 1.3, color: "text.secondary" }}>
            {title} {dc ? <span className="drcr">{dc}</span> : null}
          </Typography>
          <Wall loads={loads} width={widths[side]}>{draw}</Wall>
        </Box>
      ))}
    </Box>
  );
}
