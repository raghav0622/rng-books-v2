"use client";

import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { fireDateString } from "@/schema-utils";
import { ArrowDownward, ArrowUpward, ExpandMore, UnfoldLess, UnfoldMore } from "@mui/icons-material";
import { Amount, Box, ButtonBase, IconButton, Stack, Tip, Typography } from "@/components/ui";
import { figure, framed } from "@/core/theme/theme";
import { tokens } from "@/core/theme/tokens";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { Block, BlockHead, ChipText, chip, chipWords, chips } from "../group/Block";
import type { Group } from "../group/_schema";
import { FIXED_SPACE, type Load, PAD } from "../group/measure";
import { useGroupColours } from "../group/useColours";
import { Wall, useRoom } from "../group/Wall";
import { ListFilter } from "../keyboard/ListFilter";
import { useStatementPreview } from "../report/StatementPreview";
import { useFYWatch } from "../state";
import { balanceColor, drCr } from "../utils/drcr";
import { usePhoneLayout } from "@/components/LongList";
import { SortButton } from "@/components/SortButton";
import { BookCard, DOTS } from "./BookCard";
import { type BookNode, GroupInside, type GroupNode, booksIn, cardOf, wideOf } from "./GroupInside";
import { type BookInfo, type BooksSort, type BooksSortKey, booksBlocks, booksTableRows } from "./bookTableRows";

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

/** Width of the arrow at the end of a group's head. */
const ARROW = 26;

/** Only what the list is sorted by; the rest is in the tooltip. */
const noteOf = ({ entries, last }: BookNode, key: BooksSortKey) =>
  key === "entries" ? `${entries} ${entries === 1 ? "entry" : "entries"}` : key === "last" ? (last ? fireDateString(last) : "No entries") : undefined;

/** All accounts or ledgers: every group a block in its colour, every book a card in it. */
export function BooksWall({ kind, roots, actions }: { kind: "account" | "ledger"; roots: Group[]; actions?: ReactNode }) {
  const fy = useFYWatch();
  const colours = useGroupColours();
  const hasKeyboard = useHasKeyboard();
  const phone = usePhoneLayout();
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
  const rows = useMemo(() => booksTableRows(roots, books, { sort, filter, closed }), [roots, books, sort, filter, closed]);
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
  const allClosed = closed.size >= groupIds.length && groupIds.length > 0;
  const gain = kind === "account" ? totals.dr : totals.cr;
  const loss = kind === "account" ? totals.cr : totals.dr;

  const { ref, width } = useRoom();
  const { groups, loose, empty, loads } = useMemo(() => {
    const { groups, loose, empty } = booksBlocks(rows);
    const size = { kind, headEnd: ARROW, cardEnd: phone ? DOTS : 0, noteOf: (book: BookNode) => noteOf(book, sort.key) };
    const wide = groups.map((node) => wideOf(node as GroupNode, size));
    const outside = booksIn(loose);
    const total = outside.reduce((sum, node) => sum + node.balance, 0);
    const own: (Load & { name: string })[] = [];
    if (outside.length) own.push({ id: "loose", name: "Not in a group", value: total, dc: total ? drCr(total, kind) : undefined, cardEnd: size.cardEnd, cards: outside.map((book) => cardOf(book, size)) });
    if (empty.length) own.push({ id: "empty", name: "Groups with no books", cards: empty.map(({ name }) => ({ name })) });
    return { groups: wide, loose: outside, empty, loads: [...wide.map((one) => one.load), ...own] };
  }, [rows, phone, kind, sort.key]);

  const card = (book: BookNode) => {
    const { id, name, balance, entries, last } = book;
    const about = entries ? `${entries} ${entries === 1 ? "entry" : "entries"}, last ${last ? fireDateString(last) : "—"}` : "No entries";
    return <BookCard key={id} kind={kind} id={id} name={name} balance={balance} note={noteOf(book, sort.key)} title={`${name}\n${about}${hasKeyboard ? "\nClick: preview · Shift + click: open · Ctrl + click: new tab" : ""}`} />;
  };

  const head = (node: GroupNode, inner = true) => (
    <Box sx={{ position: "relative", pr: `${ARROW}px` }}>
      <BlockHead
        inner={inner}
        name={<>{node.name + FIXED_SPACE}<Box component="span" sx={{ fontWeight: 500, opacity: 0.6 }}>{node.books}</Box></>}
        value={node.balance}
        dc={node.balance ? drCr(node.balance, kind) : undefined}
        onClick={openPreview ? () => openPreview({ type: "group", id: node.id }) : undefined}
      />
      <IconButton
        aria-label={`${node.open ? "Close" : "Open"} ${node.name}`}
        aria-expanded={node.open}
        disabled={!!filter}
        onClick={() => toggle(node.id)}
        sx={{ position: "absolute", top: { xs: -8, md: -4 }, right: { xs: -5, md: -2 }, width: { xs: 36, md: 28 }, height: { xs: 36, md: 28 }, p: 0, color: "inherit", "& svg": { fontSize: 20, transition: "transform .2s", transform: node.open ? "none" : "rotate(-90deg)" } }}
      >
        <ExpandMore />
      </IconButton>
    </Box>
  );

  const block = (index: number, width: number) => {
    const group = groups[index];
    if (group) {
      return (
        <Block colour={colours.get(group.node.id)} aria-label={group.node.name}>
          {head(group.node, false)}
          <GroupInside of={group} width={width - 2 * PAD.block[1]} head={head} card={card} />
        </Block>
      );
    }
    const { id, name, value, dc } = loads[index];
    return (
      <Block aria-label={name}>
        <BlockHead name={name} value={value} dc={dc} />
        <Box sx={chips}>
          {id === "loose"
            ? loose.map(card)
            : empty.map((node) => (
                <ButtonBase key={node.id} onClick={() => openPreview?.({ type: "group", id: node.id })} sx={{ ...chip, ...chipWords }}>
                  <ChipText name={node.name} />
                </ButtonBase>
              ))}
        </Box>
      </Block>
    );
  };

  const totalsLine = (
    <Stack direction="row" columnGap={1.5} flexWrap="wrap" justifyContent={phone && actions ? "flex-end" : "flex-start"} sx={{ ...figure, ml: { md: "auto" }, px: 0.5, fontSize: { xs: 14.5, md: 15 }, lineHeight: 1.3, whiteSpace: "nowrap" }}>
      {phone && actions ? null : <Box component="span" sx={{ color: "text.secondary" }}>{list.length} books</Box>}
      <Box component="span" sx={{ color: balanceColor(1) }}><Amount value={gain} dc={drCr(1, kind)} /></Box>
      <Box component="span" sx={{ color: balanceColor(-1) }}><Amount value={loss} dc={drCr(-1, kind)} /></Box>
    </Stack>
  );

  return (
    <Stack gap={{ xs: 0.75, md: 1 }}>
      <Stack direction="row" columnGap={{ xs: 0.75, md: 1 }} rowGap={0.75} alignItems="center" flexWrap={{ xs: "nowrap", md: "wrap" }}>
        <ListFilter value={filter} onChange={setFilter} placeholder="Filter: book or group" count={rows.filter((r) => r.type === "book").length} />
        {phone ? (
          <SortButton
            options={SORT_CHOICES}
            value={`${sort.key}:${sort.dir}`}
            onChange={(value) => {
              const [key, dir] = value.split(":") as [BooksSortKey, "asc" | "desc"];
              setSort({ key, dir });
            }}
          />
        ) : null}
        <Stack direction="row" alignItems="center" role="group" aria-label="Sort by" sx={{ display: { xs: "none", md: "flex" }, p: "3px", gap: "2px", borderRadius: "13px", bgcolor: tokens.soft }}>
          {SORTS.map(({ key, label }) => {
            const active = sort.key === key;
            const Arrow = sort.dir === "asc" ? ArrowUpward : ArrowDownward;
            return (
              <ButtonBase
                key={key}
                aria-pressed={active}
                onClick={() => sortBy(key)}
                sx={{ px: 1.25, height: 32, gap: 0.25, borderRadius: "10px", fontSize: 13, fontWeight: 600, color: active ? "text.primary" : "text.secondary", bgcolor: active ? "#fff" : "transparent", boxShadow: active ? "0 1px 3px rgba(44,40,36,.16)" : "none", transition: "background-color .15s", "&:hover": { color: "text.primary", bgcolor: active ? "#fff" : tokens.softOver }, "&:focus-visible": { outlineOffset: -2 } }}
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
              sx={framed}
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
        <Box ref={ref}>
          <Wall loads={loads} width={width}>{block}</Wall>
        </Box>
      )}
    </Stack>
  );
}
