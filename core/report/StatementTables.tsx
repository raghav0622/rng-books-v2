"use client";

import { usePhoneLayout } from "@/components/LongList";
import { Amount, Box, ButtonBase, Stack, Typography } from "@/components/ui";
import { HEADER_HEIGHT } from "@/core/layout/constants";
import { heading } from "@/core/theme/theme";
import { tokens } from "@/core/theme/tokens";
import { type MouseEventHandler, type ReactNode, type Ref, useMemo } from "react";
import type { Group } from "../group/_schema";
import { heightOfLines, packLines } from "../group/pack";
import { useGroupColours } from "../group/useColours";
import { InLines, useRoom } from "../group/Wall";
import { type BookKind, balanceColor, drCr } from "../utils/drcr";
import { useOpenItem, useStatementPreview } from "./StatementPreview";
import { FOOT_SIZE, LINE_HEIGHT, NAME_GAP, NET, TABLE, type Table, type TableRow, groupTable, insetOf, openBook, tableHeight, tableLists } from "./statementTable";

const { phone, wide } = TABLE;
const both = (size: "size" | "row" | "indent" | "head" | "title" | "foot") => ({ xs: phone[size], md: wide[size] });
const sides = (y: "padY" | null) => ({ xs: `${y ? phone[y] : 0}px ${phone.padX}px`, md: `${y ? wide[y] : 0}px ${wide.padX}px` });
const EDGE = `1px solid ${tokens.inkSoft}`;
const twoColumns = { display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", columnGap: `${NAME_GAP}px`, alignItems: "baseline", alignContent: "center", width: "100%", textAlign: "left" } as const;

/** The table as the report draws it: a strong line around it and between its two sides, light ones between all others. */
const look = {
  display: "flex",
  flexDirection: "column",
  flex: 1,
  minWidth: 0,
  border: EDGE,
  borderRadius: "11px",
  overflow: "clip",
  bgcolor: "background.paper",
  fontSize: both("size"),
  fontStretch: { xs: "84%", md: "88%" },
  lineHeight: LINE_HEIGHT,
  "& .lists": { display: "flex", flex: 1 },
  "& .list, & .total": { flexShrink: 0, minWidth: 0 },
  "& .list + .list": { borderLeft: `1px solid ${tokens.lineStrong}` },
  "& .list + .list.first, & .total + .total": { borderLeft: EDGE },
  // The names of the sides stay in view as long as their lists do.
  "& .side": { ...twoColumns, position: "sticky", top: { xs: HEADER_HEIGHT.phone, md: HEADER_HEIGHT.wide }, zIndex: 1, height: both("head"), p: sides(null), bgcolor: tokens.soft, borderBottom: EDGE, fontSize: "0.92em", color: tokens.inkSoft, whiteSpace: "nowrap" },
  "& .side b": { overflow: "hidden", textOverflow: "ellipsis", fontWeight: 700 },
  "& .side span": { color: tokens.muted },
  "& .line": { ...twoColumns, minHeight: both("row"), p: sides("padY"), color: tokens.ink },
  "& .line + .line": { borderTop: `1px solid ${tokens.line}` },
  "& .line > :first-of-type": { overflowWrap: "anywhere" },
  "& .line > :last-child": { whiteSpace: "nowrap", color: tokens.inkSoft },
  "& .bold, & .bold > :last-child": { fontWeight: 700, color: tokens.ink },
  "& .book": { pl: { xs: `${phone.padX + phone.indent}px`, md: `${wide.padX + wide.indent}px` }, color: tokens.inkSoft },
  "& button": { font: "inherit", outlineOffset: "-2px" },
  "@media (hover: hover)": { "& button.line:hover": { bgcolor: tokens.pale } },
  "& .title": { ...twoColumns, minHeight: both("title"), p: sides("padY"), borderBottom: EDGE, "& h4": { ...heading, m: 0, fontSize: "1.14em", overflowWrap: "anywhere" }, "& span": { fontSize: "0.88em", color: tokens.inkSoft } },
  "& .totals": { display: "flex", borderTop: EDGE },
  "& .total, & .net": { ...twoColumns, minHeight: both("foot"), p: sides(null), fontWeight: 700, fontSize: `${FOOT_SIZE}em` },
  "& .net": { borderTop: EDGE },
  // Ruled off with two lines, as in a hand-kept ledger.
  "& .total > :last-child, & .net > :last-child": { borderBottom: `3px double ${tokens.inkSoft}`, whiteSpace: "nowrap" },
} as const;

/** One line: a name and its amount. Without something to do it cannot be pressed. */
export function TableLine({ row, inset, ground, mark, onClick }: { row: TableRow; inset?: number; ground?: string; /** After the name. */ mark?: ReactNode; onClick?: MouseEventHandler }) {
  const bold = row.kind === "own" || row.kind === "head" || row.item?.recordType === "group";
  const props = { className: `line ${row.kind}${bold ? " bold" : ""}`, "data-row": row.id, "data-book": row.item?.id, style: { backgroundColor: ground, paddingRight: inset ? inset + wide.padX : undefined } };
  const words = (
    <>
      <span>{row.name}{mark}</span>
      <span><Amount value={row.value} /></span>
    </>
  );
  return onClick ? <ButtonBase {...props} onClick={onClick}>{words}</ButtonBase> : <div {...props}>{words}</div>;
}

type Own = (row: TableRow) => ReactNode;

/** A table at its width: each side in as many lists as it needs, the two sides always beside each other. */
function TableBox({ table, width, heads, title, kind, own }: { table: Table; width: number; heads: [string, string]; title?: ReactNode; kind: BookKind; /** Draws a line that is no book in its own way. */ own?: Own }) {
  const phoneLayout = usePhoneLayout();
  const colours = useGroupColours();
  const open = useOpenItem();
  const lists = useMemo(() => tableLists(table, width, phoneLayout), [table, width, phoneLayout]);
  const count = lists[0].length + lists[1].length;
  const { totals, net } = table;
  return (
    <Box sx={look}>
      {title}
      <div className="lists">
        {lists.flatMap((listsOfSide, side) => {
          const inset = insetOf(table.sides[side], width / count, phoneLayout);
          return listsOfSide.map((rows, at) => (
            <div key={`${side}${at}`} className={at ? "list" : "list first"} style={{ width: `${100 / count}%` }}>
              {lists[0].length && lists[1].length ? <div className="side"><b>{at ? "" : heads[side]}</b><span>Amount ₹</span></div> : null}
              {rows.map((row) => {
                const special = own?.(row);
                if (special) return <Box key={row.id}>{special}</Box>;
                const { item } = row;
                return <TableLine key={row.id} row={row} inset={row.kind === "book" ? inset : 0} ground={row.kind === "head" ? colours.get(row.id)?.c : undefined} onClick={item ? (event) => open(item, event) : undefined} />;
              })}
            </div>
          ));
        })}
      </div>
      {totals ? (
        <div className="totals">
          {totals.map((total, side) => (
            <div key={side} className="total" style={{ width: `${(100 * lists[side].length) / count}%` }}>
              <span>Total</span>
              <span><Amount value={total} /></span>
            </div>
          ))}
        </div>
      ) : null}
      {net === undefined ? null : (
        <div className="net">
          <span>{NET}</span>
          <Box component="span" sx={{ color: net ? balanceColor(net) : undefined }}><Amount value={net} dc={net ? drCr(net, kind) : undefined} /></Box>
        </div>
      )}
    </Box>
  );
}

export type StatementPage = {
  title: string;
  kind: BookKind;
  /** The names of its two sides. */
  heads: [left: string, right: string];
  table: Table;
  /** Those that are one line in the table: each has a table of its own below it. */
  groups: Group[];
  own?: Own;
  /** To scroll to it. */
  at?: Ref<HTMLElement>;
};

const GROUP_SIDES: Record<BookKind, [string, string]> = { account: ["Liabilities (Cr)", "Assets (Dr)"], ledger: ["Dr", "Cr"] };
/** Between two statements beside each other, between one and the next below it, and between tables of groups. */
const GAP = { beside: 18, below: 14, groups: 8 };
const TITLE = 44;
const GROUPS_TITLE = 38;

/** A statement and the tables of its groups, and how high all of it is at any width. */
function usePage(page: StatementPage) {
  const phoneLayout = usePhoneLayout();
  const { table, groups } = page;
  return useMemo(() => {
    const tables = groups.map(groupTable);
    const shown = tables.flatMap((own, at) => (own.books ? [{ group: groups[at], table: own }] : []));
    const heights = shown.map((one) => tableHeight(one.table, phoneLayout));
    const statement = tableHeight(table, phoneLayout);
    const known = new Map<number, number>();
    const heightAt = (width: number) => {
      let height = known.get(width);
      if (height === undefined) known.set(width, (height = TITLE + statement(width) + (shown.length ? GROUPS_TITLE + heightOfLines(packLines(heights, width, GAP.groups), GAP.groups) : 0)));
      return height;
    };
    return { shown, heights, heightAt };
  }, [table, groups, phoneLayout]);
}

function PageOf({ page, of: { shown, heights }, width, end }: { page: StatementPage; of: ReturnType<typeof usePage>; width: number; end?: ReactNode }) {
  const colours = useGroupColours();
  const openPreview = useStatementPreview();
  const { title, kind, heads, table, own, at } = page;
  return (
    <Box ref={at} component="section" aria-label={title} sx={{ minWidth: 0, flexShrink: 0, scrollMarginTop: 72 }} style={{ width }}>
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ minHeight: 38, mb: "6px" }}>
        <Typography component="h2" noWrap sx={{ ...heading, flex: 1, minWidth: 0, fontSize: { xs: 22, md: 27 }, lineHeight: 1.25, pl: "2px" }}>{title}</Typography>
        {end}
      </Stack>
      <Box sx={{ display: "flex" }}>
        <TableBox table={table} width={width} heads={heads} kind={kind} own={own} />
      </Box>
      {shown.length ? (
        <>
          <Stack direction="row" alignItems="baseline" gap={1} sx={{ mt: "12px", mb: "5px", pl: "2px", minHeight: 21 }}>
            <Typography component="h3" sx={{ ...heading, fontSize: 17, lineHeight: 1.2 }}>Groups of the {title}</Typography>
            <Typography component="span" noWrap sx={{ minWidth: 0, fontSize: 12.5, lineHeight: 1.2, color: "text.secondary" }}>one line above, every book here</Typography>
          </Stack>
          <InLines heights={heights} ids={shown.map(({ group }) => group.id)} width={width} gap={GAP.groups}>
            {(index, wideness) => {
              const { group, table: books } = shown[index];
              return (
                <TableBox
                  table={books}
                  width={wideness}
                  kind={kind}
                  heads={GROUP_SIDES[kind]}
                  title={
                    <ButtonBase className="title" onClick={() => openPreview?.({ type: "group", id: group.id })} style={{ backgroundColor: colours.get(group.id)?.c }}>
                      <h4>{group.name}</h4>
                      <span>{books.books} {books.books === 1 ? "book" : "books"}</span>
                    </ButtonBase>
                  }
                />
              );
            }}
          </InLines>
        </>
      ) : null}
    </Box>
  );
}

/**
 * The two statements as the report has them. On a wide screen they lie beside
 * each other like the pages of an open book, unless one under the other is
 * lower. `tools` stands beside the first title, `choice` at the end of the line.
 */
export function StatementTables({ first, second, tools, choice }: { first: StatementPage; second: StatementPage; tools?: ReactNode; choice: ReactNode }) {
  const { ref, width } = useRoom();
  const one = usePage(first);
  const two = usePage(second);
  const own = useMemo(() => (width ? openBook(one.heightAt, two.heightAt, width, GAP.beside) : null), [one, two, width]);
  const beside = own !== null;
  return (
    <Box ref={ref} sx={{ display: "flex", alignItems: "flex-start" }} style={{ flexDirection: beside ? "row" : "column", gap: beside ? GAP.beside : GAP.below }}>
      {width ? (
        <>
          <PageOf page={first} of={one} width={own ?? width} end={<>{tools}{beside ? null : choice}</>} />
          <PageOf page={second} of={two} width={own === null ? width : width - GAP.beside - own} end={beside ? choice : null} />
        </>
      ) : null}
    </Box>
  );
}
