"use client";

import { EmptyState, PageHeader, SortButton } from "@/components";
import { ListSkeleton } from "@/components/Skeletons";
import { EntryActions, useFYWatch } from "@/core";
import { accountTransfers, transferAccounts, transferPairs } from "@/core/book/accountTransfers";
import { entryInPeriod, fyPeriodChips } from "@/core/book/periodFilter";
import { ListFilter, rowMatches } from "@/core/keyboard/ListFilter";
import { SortState, nextSort, sortRows } from "@/core/utils/sortRows";
import { useYearVouchers } from "@/core/year/hooks";
import { balanceColor, money } from "@/core/utils/drcr";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import { ArrowBack, SwapHorizOutlined } from "@mui/icons-material";
import {
  Button,
  Container,
  Link as MuiLink,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
} from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { RowChunks, usePhoneLayout, useRowWindow } from "@/components/LongList";
import { PeriodChips } from "@/core/book/PeriodChips";
import { useMemo, useState } from "react";

type SortKey = "date" | "to" | "narration" | "amount";

const COLUMNS: { key: SortKey; label: string; align?: "right" }[] = [
  { key: "date", label: "Date" },
  { key: "to", label: "Particulars" },
  { key: "narration", label: "Narration" },
  { key: "amount", label: "Dr", align: "right" },
];

const SORTS: [`${SortKey}:${"asc" | "desc"}`, string][] = [
  ["date:asc", "Date, oldest first"],
  ["date:desc", "Date, newest first"],
  ["to:asc", "Account, A–Z"],
  ["to:desc", "Account, Z–A"],
  ["amount:desc", "Amount, largest first"],
  ["amount:asc", "Amount, smallest first"],
];

export default function AccountTransfersPage() {
  const ready = useYearVouchers();
  const phone = usePhoneLayout();
  const fy = useFYWatch();
  const [periodId, setPeriodId] = useState("fy");
  const [filter, setFilter] = useState("");
  const [pairKey, setPairKey] = useState<string | null>(null);
  const [sort, setSort] = useState<SortState<SortKey>>({ key: "date", dir: "asc" });

  const names = useMemo(() => new Map(fy.accounts.map((book) => [book.id, book.name])), [fy.accounts]);
  const nameOf = (id: string) => names.get(id) ?? "Missing book";
  const chips = useMemo(
    () => fyPeriodChips(fy.name, fireDate(fy.fyStart), fireDate(fy.fyEnd)),
    [fy.name, fy.fyStart, fy.fyEnd]
  );
  const period = (chips.find((chip) => chip.id === periodId) ?? chips[0]).period;

  const all = useMemo(() => accountTransfers(fy.transactions), [fy.transactions]);
  const inPeriod = all.filter((row) => entryInPeriod(row, period, fireDate(fy.fyStart), fireDate(fy.fyEnd)));
  const pairs = transferPairs(inPeriod, names);
  const accounts = transferAccounts(inPeriod, names);
  // A pair with nothing in the new period must not hide every row.
  const pair = pairs.find((item) => item.key === pairKey);
  const shown = inPeriod.filter(
    (row) =>
      (!pair || (row.from === pair.from && row.to === pair.to)) &&
      (!filter || rowMatches(filter, nameOf(row.from), nameOf(row.to), row.narration, row.amount, fireDateString(row.date)))
  );
  const rows = sortRows(shown, sort, (row, key) =>
    key === "date" ? fireDate(row.date).getTime() : key === "to" ? nameOf(row.to) : row[key]
  );
  const { count, end } = useRowWindow(rows.length, `${sort.key}:${sort.dir}:${filter}:${periodId}:${pairKey}`);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  // On phones the name fills its cell, so it is easy to press.
  const book = (id: string) => (
    <MuiLink component={Link} href={`/company/${fy.id}/account/${id}`} underline="hover" color="inherit" sx={{ display: { xs: "block", md: "inline" }, py: { xs: 1, md: 0 } }}>
      {nameOf(id)}
    </MuiLink>
  );

  // Phones have Accounts in the bottom bar.
  const back = phone ? undefined : (
    <Button component={Link} href={`/company/${fy.id}/accounts`} size="small" variant="outlined" startIcon={<ArrowBack />} sx={{ minHeight: 36, flexShrink: 0 }}>
      Accounts
    </Button>
  );

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 1.25, md: 2 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader
        eyebrow={"FY " + fy.name}
        title="Account to account"
        subtitle="Money moved from one of your accounts to another"
        actions={all.length ? undefined : back}
      />
      {!ready ? (
        <ListSkeleton rows={12} />
      ) : all.length === 0 ? (
        <EmptyState icon={<SwapHorizOutlined />} title="No account to account entries yet">
          Cash put in the bank, or bank to bank, shows up here on its own.
        </EmptyState>
      ) : (
        <>
          <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1 }}>
            {back}
            <PeriodChips chips={chips} value={period} onChange={(next) => setPeriodId(next.id)} />
          </Stack>

          {accounts.length ? (
            <TableContainer
              component={Paper}
              variant="outlined"
              sx={{
                borderRadius: 3,
                mb: 1.5,
                maxWidth: 760,
                // Not on phones: there the page scrolls, not a table inside it.
                maxHeight: { md: 330 },
                "& .MuiTableCell-root": { py: 0.6, px: { xs: 0.4, sm: 2 }, fontSize: { xs: "clamp(11.5px, 3.1vw, 13px)", sm: 13.25 }, letterSpacing: { xs: -0.3, sm: 0 }, whiteSpace: "nowrap" },
                "& .MuiTableCell-root:first-of-type": { whiteSpace: "normal", pl: { xs: 1, sm: 2 } },
                "& .MuiTableCell-root:last-of-type": { pr: { xs: 1, sm: 2 } },
                "& .MuiTableCell-head": { fontSize: 11 },
                "& tr:last-of-type .MuiTableCell-body": { borderBottom: 0 },
              }}
            >
              <Table size="small" stickyHeader aria-label="Moved in and out of each account">
                <TableHead>
                  <TableRow>
                    <TableCell>Account</TableCell>
                    <TableCell align="right">Dr<Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}> (came in)</Box></TableCell>
                    <TableCell align="right">Cr<Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}> (went out)</Box></TableCell>
                    <TableCell align="right">Net balance</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {accounts.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell sx={{ fontWeight: 600, "&&": { py: { xs: 0, md: 0.6 } } }}>{book(row.id)}</TableCell>
                      <TableCell align="right">{row.dr ? currency(row.dr) : "—"}</TableCell>
                      <TableCell align="right">{row.cr ? currency(row.cr) : "—"}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, color: row.net ? balanceColor(row.net) : undefined }}>
                        {row.net ? money(row.net, "account") : currency(0)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow sx={{ "& .MuiTableCell-root": { fontWeight: 700, position: "sticky", bottom: 0, bgcolor: "#F5F3EF" } }}>
                    <TableCell>Total</TableCell>
                    <TableCell align="right">{currency(accounts.reduce((sum, row) => sum + row.dr, 0))}</TableCell>
                    <TableCell align="right">{currency(accounts.reduce((sum, row) => sum + row.cr, 0))}</TableCell>
                    <TableCell align="right">{currency(0)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          ) : null}

          {pairs.length ? (
            <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(3, 1fr)" }, mb: 1.5 }}>
              {pairs.map((item) => {
                const active = item.key === pair?.key;
                return (
                  <Box
                    key={item.key}
                    component="button"
                    type="button"
                    aria-pressed={active}
                    title={active ? "Show every entry" : "Show only these entries"}
                    onClick={() => setPairKey(active ? null : item.key)}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      minWidth: 0,
                      px: 1.25,
                      py: { xs: 1.25, md: 0.75 },
                      font: "inherit",
                      textAlign: "left",
                      cursor: "pointer",
                      border: "1px solid",
                      borderColor: active ? "#5C5245" : "#E6E2DA",
                      borderRadius: 2,
                      bgcolor: active ? "#F5F3EF" : "background.paper",
                    }}
                  >
                    <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: { xs: 14, md: 13 }, fontWeight: 600 }}>
                      {nameOf(item.from)}
                      <Box component="span" sx={{ color: "text.disabled", mx: 0.5 }}>→</Box>
                      {nameOf(item.to)}
                    </Typography>
                    <Typography sx={{ fontSize: { xs: 12.5, md: 11.5 }, color: "text.secondary" }}>{item.count}</Typography>
                    <Typography sx={{ fontSize: { xs: 14, md: 13 }, fontWeight: 700, whiteSpace: "nowrap" }}>{currency(item.amount)}</Typography>
                  </Box>
                );
              })}
            </Box>
          ) : null}

          <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 1.5 }}>
            <ListFilter value={filter} onChange={setFilter} placeholder="Filter: account, narration, amount, date" count={rows.length} />
            <SortButton
              options={SORTS}
              value={`${sort.key}:${sort.dir}`}
              onChange={(value) => {
                const [key, dir] = value.split(":") as [SortKey, "asc" | "desc"];
                setSort({ key, dir });
              }}
            />
          </Stack>

          {rows.length === 0 ? (
            <Typography color="text.secondary" variant="body2" sx={{ px: 0.5 }}>
              {filter ? `No entry matches “${filter}”.` : "No account to account entry in this period."}
            </Typography>
          ) : (
            <TableContainer
              component={Paper}
              variant="outlined"
              sx={{
                borderRadius: 3,
                borderColor: "divider",
                "& .MuiTableCell-root": { py: 0.6, px: { xs: 0.6, sm: 2, md: 1, lg: 2 }, fontSize: { xs: 13, sm: 13.25 } },
                "& .MuiTableCell-root:first-of-type": { pl: { xs: 1, sm: 2 } },
                "& .MuiTableCell-root:last-of-type": { pr: { xs: 0, sm: 2 } },
                "& .MuiTableCell-head": { py: 0.9, fontSize: 11 },
              }}
            >
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {COLUMNS.map(({ key, label, align }) => (
                      <TableCell
                        key={key}
                        align={align}
                        sortDirection={sort.key === key ? sort.dir : false}
                        sx={{ display: { xs: key === "narration" || key === "date" ? "none" : "table-cell", sm: key === "narration" ? "none" : "table-cell", md: "table-cell" } }}
                      >
                        <TableSortLabel
                          active={sort.key === key}
                          direction={sort.key === key ? sort.dir : "asc"}
                          onClick={() => setSort((current) => nextSort(current, key, key === "amount" ? "desc" : "asc"))}
                        >
                          <span>
                            {label}
                            {key === "amount" ? <Box component="span" sx={{ display: { sm: "none" } }}> / Cr</Box> : null}
                          </span>
                        </TableSortLabel>
                      </TableCell>
                    ))}
                    <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>Cr</TableCell>
                    <TableCell align="right" sx={{ width: { xs: 40, sm: 84 } }} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  <RowChunks rows={rows} count={count} deps={[fy]} render={(row) => (
                    <TableRow
                      key={row.id}
                      hover
                      data-entry-row
                      tabIndex={0}
                      aria-label={`${nameOf(row.from)} to ${nameOf(row.to)} on ${fireDateString(row.date)}, ${currency(row.amount).trim()}`}
                    >
                      <TableCell sx={{ display: { xs: "none", sm: "table-cell" }, whiteSpace: "nowrap", color: "text.secondary" }}>{fireDateString(row.date)}</TableCell>
                      {/* A journal entry: the account debited, then "To" the one credited. On phones without links: a tap edits the entry, and ⋮ opens its books. */}
                      <TableCell sx={{ fontWeight: 600, width: { xs: "100%", sm: "auto" }, maxWidth: { xs: 0, sm: "none" } }}>
                        {/* A small phone has no room for a date column. */}
                        <Typography noWrap sx={{ display: { sm: "none" }, fontSize: 12, color: "text.secondary" }}>
                          {fireDateString(row.date)}{row.narration ? " · " + row.narration : ""}
                        </Typography>
                        <Box>{phone ? nameOf(row.to) : book(row.to)} <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>Dr</Box></Box>
                        <Box sx={{ pl: { xs: 1, sm: 2.5 } }}><Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>To</Box> {phone ? nameOf(row.from) : book(row.from)}</Box>
                      </TableCell>
                      <TableCell
                        title={row.narration || undefined}
                        sx={{ display: { xs: "none", md: "table-cell" }, width: { md: "25%", lg: "auto" }, maxWidth: { md: 0, lg: 320 }, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "text.secondary" }}
                      >
                        {row.narration || "—"}
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: "nowrap", verticalAlign: { xs: "bottom", sm: "top" } }}>
                        {currency(row.amount)}
                        {/* Phone: both amounts in one column, one under the other. */}
                        <Box component="span" sx={{ display: { sm: "none" }, color: "text.secondary", fontWeight: 500 }}> Dr</Box>
                        <Box sx={{ display: { sm: "none" } }}>{currency(row.amount)}<Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}> Cr</Box></Box>
                      </TableCell>
                      <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" }, fontWeight: 700, whiteSpace: "nowrap", verticalAlign: "bottom" }}>{currency(row.amount)}</TableCell>
                      <TableCell align="right"><EntryActions entry={row.entry} openBooks={phone} /></TableCell>
                    </TableRow>
                  )} />
                </TableBody>
              </Table>
              {end}
              <Stack direction="row" justifyContent="flex-end" flexWrap="wrap" columnGap={2} rowGap={0.25} sx={{ px: 2, py: 1, borderTop: 1, borderColor: "divider" }}>
                <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{rows.length} {rows.length === 1 ? "entry" : "entries"}</Typography>
                <Typography sx={{ fontSize: 13, fontWeight: 700 }}>Dr {currency(total).trim()}</Typography>
                <Typography sx={{ fontSize: 13, fontWeight: 700 }}>Cr {currency(total).trim()}</Typography>
                <Typography sx={{ fontSize: 13, fontWeight: 700 }}>Net balance {currency(0).trim()}</Typography>
              </Stack>
            </TableContainer>
          )}
        </>
      )}
    </Container>
  );
}
