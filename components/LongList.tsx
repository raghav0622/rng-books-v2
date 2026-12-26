"use client";

import { useMediaQuery } from "@mui/material";
import { ReactNode, memo, useEffect, useRef, useState } from "react";

const STEP = 50;
/** Rows are added this far before they scroll into view, so the end is never seen. */
const AHEAD = "1600px 0px";

/** True on phones and small tablets, where entries are cards and not a table. */
export const usePhoneLayout = () => useMediaQuery("(max-width:899.95px)", { noSsr: true });

/** Also true on a tablet on its side or in a small window: the sidebar leaves little room there. */
export const useTightLayout = () => useMediaQuery("(max-width:1199.95px)", { noSsr: true });

/**
 * How many rows of a long list to draw. A year has hundreds of entries; drawing
 * them all at once froze the page for seconds. Put `end` right after the list.
 * `resetKey` (sort, filter, book) starts again from the top.
 */
export function useRowWindow(total: number, resetKey: string) {
  const [state, setState] = useState({ key: resetKey, count: STEP });
  const count = state.key === resetKey ? state.count : STEP;
  const mark = useRef<HTMLDivElement>(null);
  const more = count < total;

  useEffect(() => {
    if (!more || !mark.current) return;
    const watch = new IntersectionObserver(
      (seen) => {
        if (seen.some((item) => item.isIntersecting)) setState({ key: resetKey, count: count + STEP });
      },
      { rootMargin: AHEAD }
    );
    watch.observe(mark.current);
    return () => watch.disconnect();
  }, [count, more, resetKey]);

  return { count, end: more ? <div ref={mark} aria-hidden style={{ height: 1 }} /> : null };
}

type ChunkProps<Row> = { rows: Row[]; deps: unknown[]; render: (row: Row) => ReactNode };

const Chunk = memo(
  function Chunk({ rows, render }: ChunkProps<any>) {
    return <>{rows.map(render)}</>;
  },
  (before, after) =>
    before.rows.length === after.rows.length &&
    before.rows.every((row, index) => row === after.rows[index]) &&
    before.deps.length === after.deps.length &&
    before.deps.every((value, index) => Object.is(value, after.deps[index]))
);

/**
 * Draws the first `count` rows in blocks; adding a block leaves the ones above
 * alone. `deps` must name everything `render` uses besides the row.
 */
export function RowChunks<Row>({ rows, count, deps, render }: ChunkProps<Row> & { count: number }) {
  const chunks: ReactNode[] = [];
  for (let at = 0; at < Math.min(count, rows.length); at += STEP) {
    chunks.push(<Chunk key={at} rows={rows.slice(at, at + STEP)} deps={deps} render={render} />);
  }
  return <>{chunks}</>;
}
