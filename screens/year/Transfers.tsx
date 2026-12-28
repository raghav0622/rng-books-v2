"use client";

import { EmptyState, PageHeader, SortButton } from "@/components";
import { usePhoneLayout } from "@/components/LongList";
import { BlocksSkeleton } from "@/components/Skeletons";
import { Amount, Box, ButtonBase, Stack, Typography } from "@/components/ui";
import { EntryActions, useFYWatch } from "@/core";
import { type AccountTransfer, accountTransfers, transferAccounts, transferPairs } from "@/core/book/accountTransfers";
import { entryInPeriod, fyPeriodChips } from "@/core/book/periodFilter";
import { PeriodChips } from "@/core/book/PeriodChips";
import { Block, BlockTitle, ChipText, chip, chipWords } from "@/core/group/Block";
import { CardFlow } from "@/core/group/CardFlow";
import { GAP, NOTE, figureWidth, textWidth } from "@/core/group/measure";
import { ListFilter, rowMatches } from "@/core/keyboard/ListFilter";
import { pageRoom } from "@/core/layout/constants";
import Link from "@/core/navigation/Link";
import { figure, tokens } from "@/core/theme/theme";
import { balanceColor, drCr, toBy } from "@/core/utils/drcr";
import { SortState, sortRows } from "@/core/utils/sortRows";
import type { Voucher } from "@/core/voucher/_schema";
import { EntryBlocks, FEW_IN_A_MONTH } from "@/core/voucher/components/EntryBlocks";
import { daySections } from "@/core/voucher/dayBook";
import { useYearVouchers } from "@/core/year/hooks";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import { SwapHorizOutlined } from "@mui/icons-material";
import { Link as MuiLink } from "@mui/material";
import { useCallback, useMemo, useState } from "react";

type SortKey = "date" | "to" | "amount";
type Sort = `${SortKey}:${"asc" | "desc"}`;

const SORTS: [Sort, string][] = [
  ["date:asc", "Date, oldest first"],
  ["date:desc", "Date, newest first"],
  ["to:asc", "Account, A–Z"],
  ["to:desc", "Account, Z–A"],
  ["amount:desc", "Amount, largest first"],
  ["amount:asc", "Amount, smallest first"],
];
const sum = (rows: { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0);

/** One entry as a couple: the account the money came to is debited, the one it left is credited. */
function Couple({ row, nameOf, base, links }: { row: AccountTransfer<Voucher>; nameOf: (id: string) => string; base: string; /** The names open their books; without a mouse a tap anywhere edits the entry. */ links: boolean }) {
  const line = (dc: "Dr" | "Cr", id: string) => (
    <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
      <Typography noWrap title={nameOf(id)} sx={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 650, lineHeight: 1.38 }}>
        <Box component="span" sx={{ fontWeight: 450, color: "text.secondary" }}>{toBy(dc)} </Box>
        {links ? <MuiLink component={Link} href={`${base}/account/${id}`} underline="hover" color="inherit">{nameOf(id)}</MuiLink> : nameOf(id)}
      </Typography>
      <Typography component="span" noWrap sx={{ ...figure, flexShrink: 0, fontSize: 15, lineHeight: 1.3, color: balanceColor(dc === "Dr" ? 1 : -1) }}>
        <Amount value={row.amount} dc={dc} />
      </Typography>
    </Box>
  );
  const foot = [fireDateString(row.date), row.narration].filter(Boolean).join(" · ");
  return (
    <Box
      data-entry-row
      tabIndex={0}
      aria-label={`${nameOf(row.from)} to ${nameOf(row.to)} on ${fireDateString(row.date)}, ${currency(row.amount).trim()}`}
      sx={{ ...chip, flex: "1 1 262px", p: "7px 11px 6px" }}
    >
      {line("Dr", row.to)}
      {line("Cr", row.from)}
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
        <Typography title={foot} sx={{ flex: 1, minWidth: 0, fontSize: 12.5, lineHeight: 1.32, color: "text.secondary", overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflowWrap: "anywhere" }}>
          {foot}
        </Typography>
        <Box sx={{ display: "flex", my: "-9px", mr: "-9px" }}>
          <EntryActions entry={row.entry} openBooks />
        </Box>
      </Box>
    </Box>
  );
}

export default function AccountTransfersPage() {
  const ready = useYearVouchers();
  const phone = usePhoneLayout();
  const fy = useFYWatch();
  const base = `/company/${fy.id}`;
  const [periodId, setPeriodId] = useState("fy");
  const [filter, setFilter] = useState("");
  const [pairKey, setPairKey] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("date:asc");

  const names = useMemo(() => new Map(fy.accounts.map((book) => [book.id, book.name])), [fy.accounts]);
  const nameOf = useCallback((id: string) => names.get(id) ?? "Missing book", [names]);
  const chips = useMemo(
    () => fyPeriodChips(fy.name, fireDate(fy.fyStart), fireDate(fy.fyEnd)),
    [fy.name, fy.fyStart, fy.fyEnd]
  );
  const period = (chips.find((one) => one.id === periodId) ?? chips[0]).period;

  const all = useMemo(() => accountTransfers(fy.transactions), [fy.transactions]);
  const inPeriod = useMemo(() => all.filter((row) => entryInPeriod(row, period, fireDate(fy.fyStart), fireDate(fy.fyEnd))), [all, period, fy.fyStart, fy.fyEnd]);
  const pairs = useMemo(() => transferPairs(inPeriod, names), [inPeriod, names]);
  const accounts = useMemo(() => transferAccounts(inPeriod, names), [inPeriod, names]);
  // A pair with nothing in the new period must not hide every row.
  const pair = pairs.find((item) => item.key === pairKey);
  const rows = useMemo(() => {
    const shown = inPeriod.filter(
      (row) =>
        (!pair || (row.from === pair.from && row.to === pair.to)) &&
        (!filter || rowMatches(filter, nameOf(row.from), nameOf(row.to), row.narration, row.amount, fireDateString(row.date)))
    );
    const [key, dir] = sort.split(":") as [SortKey, "asc" | "desc"];
    return sortRows(shown, { key, dir } as SortState<SortKey>, (row) => (key === "date" ? fireDate(row.date).getTime() : key === "to" ? nameOf(row.to) : row.amount));
  }, [inPeriod, pair, filter, sort, nameOf]);
  const sections = useMemo(
    () => daySections(rows, sort === "date:asc" ? "asc" : sort === "date:desc" ? "desc" : null, FEW_IN_A_MONTH).map((section) => ({ ...section, sum: <Amount value={sum(section.rows)} /> })),
    [rows, sort]
  );
  const moved = sum(inPeriod);

  return (
    <Box sx={pageRoom}>
      <PageHeader title="Account to account" subtitle="Money moved from one of your accounts to another" />
      {!ready ? (
        <BlocksSkeleton />
      ) : all.length === 0 ? (
        <EmptyState icon={<SwapHorizOutlined />} title="No account to account entries yet">
          Cash put in the bank, or bank to bank, shows up here on its own.
        </EmptyState>
      ) : (
        <Box sx={{ display: "grid", gap: `${GAP.blocks}px` }}>
          <PeriodChips chips={chips} value={period} onChange={(next) => setPeriodId(next.id)} />
          {accounts.length ? (
            <Block aria-label="Each account">
              <BlockTitle end={<><Amount value={moved} dc="Dr" />, <Amount value={moved} dc="Cr" />, net <Amount value={0} /></>}>Each account</BlockTitle>
              <CardFlow
                of="accounts"
                cards={accounts.map((row) => {
                  const both = !!row.dr && !!row.cr;
                  return {
                    id: row.id,
                    width: Math.max(textWidth(row.name, 13.5), figureWidth(row.net, 14.5, "Dr"), both ? figureWidth(row.dr, NOTE, "Dr") + figureWidth(row.cr, NOTE, "Dr") + 6 : 0) + 22,
                    card: (
                      <ButtonBase component={Link} href={`${base}/account/${row.id}`} sx={{ ...chip, ...chipWords }}>
                        <ChipText
                          name={row.name || "Missing book"}
                          value={row.net}
                          dc={row.net ? drCr(row.net, "account") : undefined}
                          note={both ? <><Amount value={row.dr} dc="Dr" />, <Amount value={row.cr} dc="Cr" /></> : undefined}
                        />
                      </ButtonBase>
                    ),
                  };
                })}
              />
            </Block>
          ) : null}
          {pairs.length ? (
            <Block aria-label="From one to another">
              <BlockTitle end={pair ? "Press it again for all" : "Press one to see only its entries"}>From one to another</BlockTitle>
              <CardFlow
                of="pairs"
                cards={pairs.map((item) => {
                  const active = item.key === pair?.key;
                  const [from, to] = [nameOf(item.from), nameOf(item.to)];
                  const count = `${item.count} ${item.count === 1 ? "entry" : "entries"}`;
                  return {
                    id: item.key,
                    width: Math.max(textWidth(`${from}  ${to}`, 14) + 14, figureWidth(item.amount, 15) + 4 + textWidth(count, 12.5)) + 22,
                    card: (
                      <ButtonBase
                        aria-pressed={active}
                        title={active ? "Show every entry" : "Show only these entries"}
                        onClick={() => setPairKey(active ? null : item.key)}
                        sx={{ ...chip, ...chipWords, ...(active ? { boxShadow: `inset 0 0 0 2px ${tokens.earth}` } : null) }}
                      >
                        <Typography component="span" sx={{ fontWeight: 600, fontSize: 14, lineHeight: 1.25, overflowWrap: "anywhere" }}>
                          {from} <Box component="span" sx={{ color: tokens.faint }}>→</Box> {to}
                        </Typography>
                        <Typography component="span" sx={{ ...figure, fontSize: 15, lineHeight: 1.3 }}>
                          <Amount value={item.amount} /> <Box component="span" sx={{ fontWeight: 450, fontStretch: "100%", fontSize: 12.5, color: "text.secondary" }}>{count}</Box>
                        </Typography>
                      </ButtonBase>
                    ),
                  };
                })}
              />
            </Block>
          ) : null}

          <Stack direction="row" gap={0.75} alignItems="center" sx={{ pt: 0.5 }}>
            <ListFilter value={filter} onChange={setFilter} placeholder={phone ? "Account, narration, amount" : "Filter: account, narration, amount, date"} count={rows.length} />
            <SortButton named={!phone} options={SORTS} value={sort} onChange={setSort} />
          </Stack>

          {rows.length === 0 ? (
            <Typography color="text.secondary" variant="body2" sx={{ px: 0.5 }}>
              {filter ? `No entry matches “${filter}”.` : "No account to account entry in this period."}
            </Typography>
          ) : (
            <>
              <EntryBlocks sections={sections} reset={`${sort}:${filter}:${periodId}:${pairKey}`} deps={[nameOf, base, phone, fy.locked]}>
                {(row) => <Couple key={row.id} row={row} nameOf={nameOf} base={base} links={!phone} />}
              </EntryBlocks>
              <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "baseline", columnGap: 2, rowGap: 0.25, px: 1.5, py: 1, borderRadius: "16px", bgcolor: tokens.glow }}>
                <Typography component="span" sx={{ mr: "auto", fontSize: 14, fontWeight: 600 }}>{rows.length} {rows.length === 1 ? "entry" : "entries"}</Typography>
                {(["Dr", "Cr"] as const).map((dc) => (
                  <Typography key={dc} component="span" noWrap sx={{ ...figure, fontSize: 16, color: balanceColor(dc === "Dr" ? 1 : -1) }}><Amount value={sum(rows)} dc={dc} /></Typography>
                ))}
                <Typography component="span" noWrap sx={{ ...figure, fontSize: 16 }}>Net balance <Amount value={0} /></Typography>
              </Box>
            </>
          )}
        </Box>
      )}
    </Box>
  );
}
