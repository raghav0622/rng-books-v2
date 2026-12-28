"use client";

import { ListSkeleton } from "@/components/Skeletons";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { useCompanyWatch, useFYWatch } from "@/core";
import { previousYearOf, toInsightBooks, useLoadYearLedgers } from "@/core/insights/_api";
import {
  ComparisonRow,
  InsightBook,
  MonthRow,
  compareYears,
  comparisonDates,
  monthlyFlow,
} from "@/core/insights/monthly";
import { CashFlow, SpendRow, cashFlow, topSpends } from "@/core/insights/cashflow";
import { monthsOfYear } from "@/core/recurring/schedule";
import { money } from "@/core/utils/drcr";
import { alphabetical } from "@/core/utils/sortOrder";
import { useYearContext } from "@/core/year";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import {
  Alert,
  Button,
  Card,
  Container,
  FormControlLabel,
  Link as MuiLink,
  MenuItem,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { Fragment, useEffect, useMemo, useState } from "react";

const ALL = "all";
const plain = (value: number) => (value ? currency(value).trim() : "–");
const signed = (value: number) =>
  value ? `${value > 0 ? "+" : "−"} ${currency(Math.abs(value)).trim()}` : "–";

/** Phone screens are narrow: smaller figures and tighter cells keep all columns in view. */
const tableSx = {
  "& td, & th": { px: { xs: 0.5, sm: 2 }, py: { xs: 0.75, sm: 1 }, fontSize: { xs: 11.5, sm: 13.5 } },
  "& td:first-of-type, & th:first-of-type": { pl: { xs: 1, sm: 2 } },
  "@media (max-width: 359px)": {
    "& td, & th": { px: 0.4, fontSize: 10, letterSpacing: 0 },
  },
  "& .num": { textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" },
} as const;

function MonthTable({ rows }: { rows: MonthRow[] }) {
  const total = rows.reduce(
    (sum, row) => ({ in: sum.in + row.in, out: sum.out + row.out, net: sum.net + row.net }),
    { in: 0, out: 0, net: 0 }
  );
  const cells = (row: { in: number; out: number; net: number }) => (
    <>
      <TableCell className="num">{plain(row.in)}</TableCell>
      <TableCell className="num">{plain(row.out)}</TableCell>
      <TableCell className="num" sx={{ fontWeight: 700, color: row.net < 0 ? "error.main" : row.net > 0 ? "success.main" : undefined }}>
        {signed(row.net)}
      </TableCell>
    </>
  );
  return (
    <Card sx={{ overflowX: "auto" }}>
      <Table size="small" sx={tableSx}>
        <TableHead>
          <TableRow>
            <TableCell>Month</TableCell>
            <TableCell className="num">Money in</TableCell>
            <TableCell className="num">Money out</TableCell>
            <TableCell className="num">Net</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key}>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{row.label}</TableCell>
              {cells(row)}
            </TableRow>
          ))}
          <TableRow sx={{ bgcolor: "#FAF9F7", "& td": { fontWeight: 700 } }}>
            <TableCell>Total</TableCell>
            {cells(total)}
          </TableRow>
        </TableBody>
      </Table>
    </Card>
  );
}

function ComparisonTable({ rows, now, before }: { rows: ComparisonRow[]; now: string; before: string }) {
  if (!rows.length) {
    return (
      <Typography variant="body2" color="text.secondary">
        No ledger has entries in either year for these dates.
      </Typography>
    );
  }
  return (
    <Card sx={{ overflowX: "auto" }}>
      <Table size="small" sx={tableSx}>
        <TableHead>
          <TableRow>
            <TableCell>Ledger</TableCell>
            <TableCell className="num">FY {before}</TableCell>
            <TableCell className="num">FY {now}</TableCell>
            <TableCell className="num" sx={{ display: { xs: "none", sm: "table-cell" } }}>
              Change
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => {
            const change = (
              <Box component="span" sx={{ fontWeight: 700, color: row.change < 0 ? "error.main" : row.change > 0 ? "success.main" : "text.secondary" }}>
                {signed(row.change)}
                {row.before ? ` (${Math.round((Math.abs(row.change) / Math.abs(row.before)) * 100)}%)` : row.now ? " (new)" : ""}
              </Box>
            );
            return (
              <TableRow key={row.id}>
                <TableCell sx={{ overflowWrap: "anywhere" }}>
                  <Box sx={{ fontWeight: 600 }}>{row.name}</Box>
                  <Box sx={{ display: { xs: "none", sm: "block" }, fontSize: 11.5, color: "text.secondary" }}>{row.group}</Box>
                  <Box sx={{ display: { sm: "none" } }}>{change}</Box>
                </TableCell>
                <TableCell className="num">{row.before ? money(row.before, "ledger") : "–"}</TableCell>
                <TableCell className="num">{row.now ? money(row.now, "ledger") : "–"}</TableCell>
                <TableCell className="num" sx={{ display: { xs: "none", sm: "table-cell" } }}>
                  {change}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

const cardSx = { bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3 } as const;

/** Biggest spends as plain bars: no chart library to load. */
function SpendBars({ top, rest, total, base }: { top: SpendRow[]; rest: number; total: number; base: string }) {
  const max = Math.max(...top.map((row) => row.amount), rest, 1);
  const bars = [...top.map((row) => ({ ...row, href: `${base}/ledger/${row.id}` })), ...(rest > 0 ? [{ id: "rest", name: "All others", amount: rest, href: "" }] : [])];
  return (
    <Box sx={{ ...cardSx, px: { xs: 1.25, md: 2 }, py: 1.25 }}>
      {bars.map((row) => (
        <Box key={row.id} sx={{ py: 0.5 }}>
          <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ fontSize: 13.5 }}>
            {row.href ? (
              <MuiLink component={Link} href={row.href} underline="hover" color="inherit" noWrap sx={{ fontWeight: 600, minWidth: 0 }}>
                {row.name}
              </MuiLink>
            ) : (
              <Box sx={{ fontWeight: 600, color: "text.secondary" }}>{row.name}</Box>
            )}
            <Box sx={{ whiteSpace: "nowrap", fontWeight: 700 }}>
              {plain(row.amount)}
              <Box component="span" sx={{ color: "text.secondary", fontWeight: 500, ml: 0.75 }}>
                {Math.round((row.amount / total) * 100)}%
              </Box>
            </Box>
          </Stack>
          <Box sx={{ mt: 0.4, height: 8, borderRadius: 4, bgcolor: "#F5F3EF", overflow: "hidden" }}>
            <Box sx={{ height: 1, width: `${Math.max(2, (row.amount / max) * 100)}%`, bgcolor: row.href ? "#B25A4F" : "#A69D8F", borderRadius: 4 }} />
          </Box>
        </Box>
      ))}
    </Box>
  );
}

function CashFlowTable({ flow }: { flow: CashFlow }) {
  return (
    <Box sx={{ ...cardSx, overflowX: "auto" }}>
      <Table size="small" sx={tableSx}>
        <TableHead>
          <TableRow>
            <TableCell>From / to</TableCell>
            <TableCell align="right">In</TableCell>
            <TableCell align="right">Out</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell sx={{ fontWeight: 700 }}>Opening cash and bank</TableCell>
            <TableCell align="right" colSpan={2} sx={{ fontWeight: 700 }}>
              {signed(flow.opening)}
            </TableCell>
          </TableRow>
          {flow.sections.map((section) => (
            <Fragment key={section.title}>
              <TableRow>
                <TableCell colSpan={3} sx={{ fontWeight: 700, bgcolor: "#FAF9F7" }}>
                  {section.title}
                </TableCell>
              </TableRow>
              {section.rows.map((row) => (
                <TableRow key={row.name}>
                  <TableCell sx={{ pl: 3 }}>{row.name}</TableCell>
                  <TableCell align="right" sx={{ color: row.in ? "success.main" : "text.disabled" }}>
                    {plain(row.in)}
                  </TableCell>
                  <TableCell align="right" sx={{ color: row.out ? "error.main" : "text.disabled" }}>
                    {plain(row.out)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell sx={{ pl: 3, color: "text.secondary" }}>Net</TableCell>
                <TableCell align="right" colSpan={2} sx={{ fontWeight: 700 }}>
                  {signed(section.net)}
                </TableCell>
              </TableRow>
            </Fragment>
          ))}
          <TableRow>
            <TableCell sx={{ fontWeight: 700 }}>Closing cash and bank</TableCell>
            <TableCell align="right" colSpan={2} sx={{ fontWeight: 700 }}>
              {signed(flow.closing)}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Box>
  );
}

function Heading({ title, hint }: { title: string; hint: string }) {
  return (
    <Box>
      <Typography sx={{ fontWeight: 700, fontSize: { xs: 16, md: 18 }, letterSpacing: "-0.015em" }}>{title}</Typography>
      <Typography variant="body2" color="text.secondary">
        {hint}
      </Typography>
    </Box>
  );
}

export default function MonthlyPage() {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  const { ensureAllEntries, entriesReady } = useYearContext();
  const loadLedgers = useLoadYearLedgers();
  const [state, setState] = useState<"loading" | "ready" | "error">(entriesReady ? "ready" : "loading");
  const [attempt, setAttempt] = useState(0);
  const [only, setOnly] = useState(ALL);
  const [lastYear, setLastYear] = useState<InsightBook[] | null>(null);
  const [comparing, setComparing] = useState<"idle" | "loading" | "error">("idle");
  const [sameDays, setSameDays] = useState(true);

  useEffect(() => {
    let live = true;
    setState((now) => (now === "ready" ? now : "loading"));
    ensureAllEntries().then(
      () => live && setState("ready"),
      () => live && setState("error")
    );
    return () => {
      live = false;
    };
  }, [ensureAllEntries, attempt]);

  const accounts = useMemo(() => toInsightBooks(fy.accounts, fy.groups), [fy.accounts, fy.groups]);
  const ledgers = useMemo(() => toInsightBooks(fy.ledgers, fy.groups), [fy.ledgers, fy.groups]);
  const months = useMemo(
    () => monthsOfYear(fireDate(fy.fyStart), fireDate(fy.fyEnd)),
    [fy.fyStart, fy.fyEnd]
  );
  const rows = useMemo(
    () => monthlyFlow(accounts, months, only === ALL ? undefined : only),
    [accounts, months, only]
  );

  const spends = useMemo(
    () => (state === "ready" ? topSpends(fy.ledgers as never, fy.groups) : null),
    [state, fy.ledgers, fy.groups]
  );
  const flow = useMemo(
    () => (state === "ready" ? cashFlow(fy.accounts as never, fy.ledgers as never, fy.groups) : null),
    [state, fy.accounts, fy.ledgers, fy.groups]
  );

  const previous = previousYearOf(company.fy ?? [], fy.fyStart);
  const dates = comparisonDates(fireDate(fy.fyStart), fireDate(fy.fyEnd));
  const comparison = useMemo(
    () =>
      lastYear
        ? compareYears(ledgers, lastYear, sameDays && dates ? dates : {})
        : [],
    // The dates only change from one day to the next.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ledgers, lastYear, sameDays]
  );

  const compare = async () => {
    if (!previous) return;
    setComparing("loading");
    try {
      setLastYear(await loadLedgers(previous.id));
      setComparing("idle");
    } catch {
      setComparing("error");
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 1.25, md: 2.5 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader eyebrow={"FY " + fy.name} title="Monthly" subtitle="Money in and out, and this year against last year" />
      {state === "error" ? (
        <EmptyState
          title="The entries could not be loaded"
          action={<Button variant="contained" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}
        >
          Check the connection and try again.
        </EmptyState>
      ) : state === "loading" ? (
        <ListSkeleton rows={10} />
      ) : (
        <Stack spacing={{ xs: 2, md: 3 }}>
          <Stack spacing={1.25}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ sm: "flex-end" }} gap={1.5}>
              <Heading
                title="Month by month"
                hint={
                  only === ALL
                    ? "All accounts together. Transfers between your own accounts are left out."
                    : "One account, transfers included. Opening balance is left out."
                }
              />
              <TextField select size="small" label="Account" value={only} onChange={(e) => setOnly(e.target.value)} sx={{ minWidth: 200 }}>
                <MenuItem value={ALL}>All accounts</MenuItem>
                {alphabetical(fy.accounts).map((account) => (
                  <MenuItem key={account.id} value={account.id}>
                    {account.name}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <MonthTable rows={rows} />
          </Stack>

          <Box sx={{ display: "grid", gap: { xs: 2, md: 3 }, gridTemplateColumns: { xs: "minmax(0,1fr)", lg: "minmax(0,1fr) minmax(0,1fr)" }, alignItems: "start" }}>
            <Stack spacing={1.25}>
              <Heading title="Where the money went" hint={spends?.total ? `Biggest expenses this year, of ${plain(spends.total)} in all.` : "No expenses yet."} />
              {spends?.total ? <SpendBars {...spends} base={`/company/${fy.id}`} /> : null}
            </Stack>
            <Stack spacing={1.25}>
              <Heading title="Cash flow" hint="Cash and bank, by where it came from and went. Moves between your own accounts left out." />
              {flow?.sections.length ? <CashFlowTable flow={flow} /> : (
                <Typography variant="body2" color="text.secondary">No money moved in cash or bank yet.</Typography>
              )}
            </Stack>
          </Box>

          <Stack spacing={1.25}>
            <Heading
              title="Compared with last year"
              hint="Ledger totals from entries, biggest change first. Red means more went out or less came in."
            />
            {!previous ? (
              <Typography variant="body2" color="text.secondary">
                This company has no earlier year to compare with.
              </Typography>
            ) : lastYear ? (
              <>
                {dates ? (
                  <FormControlLabel
                    control={<Switch size="small" checked={sameDays} onChange={(e) => setSameDays(e.target.checked)} />}
                    label={
                      <Typography variant="body2">
                        Same days only (up to {fireDateString(dates.now)} and {fireDateString(dates.before)})
                      </Typography>
                    }
                  />
                ) : null}
                <ComparisonTable rows={comparison} now={fy.name} before={previous.name} />
              </>
            ) : (
              <>
                {comparing === "error" ? (
                  <Alert severity="error">FY {previous.name} could not be loaded. Try again.</Alert>
                ) : null}
                <Button variant="outlined" onClick={compare} disabled={comparing === "loading"} sx={{ alignSelf: "flex-start" }}>
                  {comparing === "loading" ? "Loading…" : `Compare with FY ${previous.name}`}
                </Button>
              </>
            )}
          </Stack>
        </Stack>
      )}
    </Container>
  );
}
