"use client";

import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { currency, fireDateString } from "@/schema-utils";
import { ArrowDownward, ArrowUpward, ChevronRight, ExpandMore, UnfoldLess, UnfoldMore, VisibilityOutlined } from "@mui/icons-material";
import { Box, ButtonBase, IconButton, Stack, Tip, Typography } from "@/components/ui";
import { framed, tokens } from "@/core/theme/theme";
import Link from "@/core/navigation/Link";
import { ReactNode, useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { Group } from "../group/_schema";
import { ListFilter } from "../keyboard/ListFilter";
import { useRouter } from "../navigation/useRouter";
import { useStatementPreview } from "../report/StatementPreview";
import { useFYWatch } from "../state";
import { balanceColor, drCr, money } from "../utils/drcr";
import { usePhoneLayout } from "@/components/LongList";
import { SortButton } from "@/components/SortButton";
import { BookQuickMenu } from "./BookQuickMenu";
import { BookInfo, BooksSort, BooksTableRow, BooksSortKey, booksTableRows } from "./bookTableRows";
import { booksCards, masonry } from "./masonry";

const SORTS: { key: BooksSortKey; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "balance", label: "Balance" },
  { key: "last", label: "Last entry" },
  { key: "entries", label: "Entries" },
];

/** The same orders for phones, where one button holds them all. */
const SORT_CHOICES: [`${BooksSortKey}:${"asc" | "desc"}`, string][] = [
  ["name:asc", "Name, A–Z"],
  ["name:desc", "Name, Z–A"],
  ["balance:desc", "Balance, highest first"],
  ["balance:asc", "Balance, lowest first"],
  ["last:desc", "Last entry, newest first"],
  ["last:asc", "Last entry, oldest first"],
  ["entries:desc", "Entries, most first"],
  ["entries:asc", "Entries, fewest first"],
];

/** Height of a line: easy to press on a phone, close together on a wide screen. */
const ROW = { xs: 42, md: 28 };
const row = {
  display: "flex",
  alignItems: "center",
  height: ROW,
  pr: { xs: 0, md: 0.5 },
  "&:hover": { bgcolor: "#F5F3EF" },
  // On phones the buttons are always there, one under the other at the right end.
  // On wide screens they show when the row is pointed at; hidden they take no
  // room, so long names show in full.
  "& .row-action": { order: { xs: 1, md: 0 }, opacity: { md: 0 }, maxWidth: { md: 0 }, minWidth: 0, overflow: "hidden", p: { md: 0 } },
  "&:hover .row-action, &:focus-within .row-action": { opacity: 1, maxWidth: 40 },
} as const;

const CARD_WIDTH = 330;
const CARD_GAP = 10;

let lastWidth = 0;

/** Width of the grid, so it can choose how many columns fit. It opens as wide as it last was. */
function useWidth() {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(lastWidth);
  useLayoutEffect(() => {
    if (!node) return;
    const measure = () => setWidth((lastWidth = node.clientWidth));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [node]);
  return { ref: setNode, width };
}

/**
 * Accounts or Ledgers as a Pinterest-like grid: a card for each group with its
 * total and its books, one short line each, packed under the shortest column.
 */
export function BooksTable({ kind, roots, actions }: { kind: "account" | "ledger"; roots: Group[]; actions?: ReactNode }) {
  const fy = useFYWatch();
  const router = useRouter();
  const hasKeyboard = useHasKeyboard();
  const phone = usePhoneLayout();
  const rowHeight = phone ? ROW.xs : ROW.md;
  const openPreview = useStatementPreview();
  const storeKey = `rng-books:closed-${kind}-groups`;
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<BooksSort>({ key: "name", dir: "asc" });
  const [closed, setClosed] = useState<Set<string>>(new Set());

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storeKey);
      if (saved) setClosed(new Set(JSON.parse(saved) as string[]));
    } catch {}
  }, [storeKey]);
  const saveClosed = (next: Set<string>) => {
    setClosed(next);
    try {
      localStorage.setItem(storeKey, JSON.stringify(Array.from(next)));
    } catch {}
  };

  const list = kind === "account" ? fy.accounts : fy.ledgers;
  const books = useMemo(() => new Map<string, BookInfo>(list.map((b) => [b.id, b])), [list]);
  const rows = useMemo(
    () => booksTableRows(roots, books, { sort, filter, closed }),
    [roots, books, sort, filter, closed]
  );
  const groupIds = useMemo(
    () => booksTableRows(roots, books, { sort, filter: "", closed: new Set() }).filter((r) => r.type === "group").map((r) => r.id),
    [roots, books, sort]
  );
  const totals = useMemo(() => {
    let dr = 0;
    let cr = 0;
    list.forEach((b) => {
      if (drCr(b.balance || 0, kind) === "Dr") dr += Math.abs(b.balance || 0);
      else cr += Math.abs(b.balance || 0);
    });
    return { dr, cr };
  }, [list, kind]);

  const toggle = (id: string) => {
    const next = new Set(closed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    saveClosed(next);
  };
  const sortBy = (key: BooksSortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "name" ? "asc" : "desc" }
    );
  const recordType = kind === "account" ? "account-book" : "ledger-book";
  const hrefOf = (id: string) => `/company/${fy.id}/${kind}/${id}`;
  const openBook = (event: React.MouseEvent, id: string) => {
    // Ctrl / ⌘ + click: new tab. Shift + click: open the book. Click: preview.
    if (event.ctrlKey || event.metaKey) {
      window.open(hrefOf(id), "_blank", "noopener");
      return;
    }
    if (event.shiftKey || !openPreview) {
      router.push(hrefOf(id));
      return;
    }
    openPreview({ type: "book", id, recordType });
  };
  const allClosed = closed.size >= groupIds.length && groupIds.length > 0;
  const gain = kind === "account" ? totals.dr : totals.cr;
  const loss = kind === "account" ? totals.cr : totals.dr;

  const { ref: grid, width } = useWidth();
  const columnCount = Math.max(1, Math.min(5, Math.floor((width + CARD_GAP) / (CARD_WIDTH + CARD_GAP))));
  const columns = useMemo(
    () => masonry(booksCards(rows), columnCount, (card) => (card.rows.length + (card.kind === "group" ? 0 : 1)) * rowHeight + 10 + CARD_GAP),
    [rows, columnCount, rowHeight]
  );
  const line = (item: BooksTableRow) =>
            item.type === "group" ? (
              <Box key={"g-" + item.id} sx={{ ...row, borderRadius: 1.5, bgcolor: item.depth === 0 ? "#F5F3EF" : "transparent" }}>
                <ButtonBase
                  onClick={() => toggle(item.id)}
                  disabled={!!filter}
                  aria-expanded={item.open}
                  sx={{ flex: 1, minWidth: 0, height: "100%", justifyContent: "flex-start", pl: `${2 + item.depth * 14}px` }}
                >
                  {item.open ? <ExpandMore sx={{ fontSize: 16, color: "text.secondary" }} /> : <ChevronRight sx={{ fontSize: 16, color: "text.secondary" }} />}
                  <Typography noWrap sx={{ fontWeight: 700, fontSize: { xs: 14.5, md: 12.75 }, ml: 0.25 }}>{item.name}</Typography>
                  <Typography sx={{ fontSize: { xs: 12.5, md: 11 }, color: "text.disabled", fontWeight: 700, ml: 0.75 }}>{item.books}</Typography>
                </ButtonBase>
                {openPreview ? (
                  <IconButton className="row-action" size="small" aria-label={`Preview ${item.name}`} title="Preview group" onClick={() => openPreview({ type: "group", id: item.id })} sx={{ width: { xs: 38 }, height: { xs: "100%", md: "auto" }, borderRadius: 1.5, "&&": { py: { md: 0.25 } } }}>
                    <VisibilityOutlined sx={{ fontSize: { xs: 19, md: 15 } }} />
                  </IconButton>
                ) : null}
                <Typography sx={{ fontWeight: 700, fontSize: { xs: 14, md: 12.5 }, color: "text.secondary", whiteSpace: "nowrap", ml: 0.5, pr: { md: 0.5 } }}>{money(item.balance, kind)}</Typography>
              </Box>
            ) : (
              <Box
                key={"b-" + item.id}
                onClick={(event) => openBook(event, item.id)}
                title={`${item.name}\n${item.entries ? `${item.entries} ${item.entries === 1 ? "entry" : "entries"}, last ${item.last ? fireDateString(item.last) : "—"}` : "No entries"}${hasKeyboard ? "\nClick: preview · Shift + click: open · Ctrl + click: new tab" : ""}`}
                sx={{ ...row, cursor: "pointer", borderRadius: 1.5, pl: `${item.depth * 14 + (item.depth ? 6 : 4)}px` }}
              >
                <Typography
                  component={Link}
                  href={hrefOf(item.id)}
                  onClick={(event: React.MouseEvent) => event.preventDefault()}
                  noWrap
                  sx={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: { xs: 14.5, md: 13 }, color: "text.primary", textDecoration: "none" }}
                >
                  {item.name}
                </Typography>
                {/* Only what the list is sorted by; the rest is in the tooltip. */}
                {sort.key === "last" || sort.key === "entries" ? (
                  <Typography sx={{ fontSize: { xs: 12.5, md: 11 }, color: "text.secondary", whiteSpace: "nowrap", ml: 0.75 }}>
                    {sort.key === "entries" ? item.entries || "—" : item.last ? fireDateString(item.last) : "—"}
                  </Typography>
                ) : null}
                <Box className="row-action" onClick={(event) => event.stopPropagation()} sx={{ flexShrink: 0, "& .MuiIconButton-root": { p: 0.25 }, "& svg": { fontSize: { xs: 20, md: 16 } } }}>
                  <BookQuickMenu kind={kind} id={item.id} />
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: { xs: 14.5, md: 12.75 }, whiteSpace: "nowrap", ml: 0.5, pr: { md: 0.5 }, fontVariantNumeric: "tabular-nums", color: item.balance === 0 ? "text.disabled" : balanceColor(item.balance) }}>
                  {money(item.balance, kind)}
                </Typography>
              </Box>
            );

  const totalsLine = (
    <Stack
      direction="row"
      columnGap={1.5}
      flexWrap="wrap"
      justifyContent={phone && actions ? "flex-end" : "flex-start"}
      sx={{ ml: { md: "auto" }, "& p": { fontSize: { xs: 13.5, md: 12.5 }, fontWeight: 700, whiteSpace: "nowrap" } }}
    >
      {phone && actions ? null : <Typography color="text.secondary">{list.length} books</Typography>}
      <Typography color={balanceColor(1)}>{money(gain, kind)}</Typography>
      <Typography color={balanceColor(-1)}>{currency(loss).trim()} {drCr(-1, kind)}</Typography>
    </Stack>
  );

  return (
    <Stack gap={1}>
      <Stack direction="row" columnGap={{ xs: 1, md: 1.5 }} rowGap={0.75} alignItems="center" flexWrap={{ xs: "nowrap", md: "wrap" }}>
        <ListFilter value={filter} onChange={setFilter} placeholder="Filter: book or group" count={rows.filter((r) => r.type === "book").length} />
        <SortButton
          options={SORT_CHOICES}
          value={`${sort.key}:${sort.dir}`}
          onChange={(value) => {
            const [key, dir] = value.split(":") as [BooksSortKey, "asc" | "desc"];
            setSort({ key, dir });
          }}
        />
        <Stack direction="row" alignItems="center" role="group" aria-label="Sort by" sx={{ display: { xs: "none", md: "flex" }, p: "2px", gap: "2px", border: `1px solid ${tokens.edge}`, borderRadius: "9px", bgcolor: "background.paper" }}>
          {SORTS.map(({ key, label }) => {
            const active = sort.key === key;
            const Arrow = sort.dir === "asc" ? ArrowUpward : ArrowDownward;
            return (
              <ButtonBase
                key={key}
                aria-pressed={active}
                onClick={() => sortBy(key)}
                sx={{ px: 1.1, height: 30, gap: 0.25, borderRadius: "6px", fontSize: 12.5, fontWeight: 600, color: active ? "text.primary" : "text.secondary", bgcolor: active ? tokens.wash : "transparent", transition: "background-color .15s", "&:hover": { bgcolor: active ? tokens.wash : tokens.hover, color: "text.primary" }, "&:focus-visible": { outlineOffset: -2 } }}
              >
                {label}
                {active ? <Arrow sx={{ fontSize: 14 }} /> : null}
              </ButtonBase>
            );
          })}
        </Stack>
        <Tip title={allClosed ? "Open all groups" : "Close all groups"}>
          <span>
            <IconButton
              size="small"
              disabled={!!filter || !groupIds.length}
              aria-label={allClosed ? "Open all groups" : "Close all groups"}
              onClick={() => saveClosed(new Set(allClosed ? [] : groupIds))}
              sx={[framed, { width: { xs: 40, md: 36 }, height: { xs: 40, md: 36 } }]}
            >
              {allClosed ? <UnfoldMore fontSize="small" /> : <UnfoldLess fontSize="small" />}
            </IconButton>
          </span>
        </Tip>
        {phone ? null : actions}
        {phone ? null : totalsLine}
      </Stack>
      {phone ? (
        <Stack direction="row" gap={1} alignItems="center" justifyContent="space-between">
          {actions}
          {totalsLine}
        </Stack>
      ) : null}

      {rows.length === 0 ? (
        <Typography color="text.secondary" variant="body2" sx={{ px: 0.5 }}>
          {filter ? `No book or group matches “${filter}”.` : "No books yet."}
        </Typography>
      ) : (
        <Box ref={grid} sx={{ display: "flex", alignItems: "flex-start", gap: `${CARD_GAP}px` }}>
          {columns.map((cards, index) => (
            <Stack key={index} gap={`${CARD_GAP}px`} sx={{ flex: "1 1 0", minWidth: 0 }}>
              {cards.map((card) => (
                <Box
                  key={card.id}
                  sx={{ border: 1, borderColor: "divider", borderRadius: 3, bgcolor: "background.paper", p: 0.5, boxShadow: tokens.shadowSm, transition: "box-shadow .15s", "&:hover": { boxShadow: tokens.shadowMd } }}
                >
                  {card.kind === "group" ? null : (
                    <Typography sx={{ height: ROW, lineHeight: `${rowHeight}px`, px: 1, fontSize: { xs: 13, md: 12 }, fontWeight: 700, color: "text.secondary" }}>
                      {card.kind === "loose" ? "Not in a group" : "Groups with no books"}
                    </Typography>
                  )}
                  {card.rows.map(line)}
                </Box>
              ))}
            </Stack>
          ))}
        </Box>
      )}
    </Stack>
  );
}
