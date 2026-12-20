"use client";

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
import { monthsOfYear } from "@/core/recurring/schedule";
import { money } from "@/core/utils/drcr";
import { alphabetical } from "@/core/utils/sortOrder";
import { useYearContext } from "@/core/year";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import {
  Alert,
  Box,
  Button,
  Card,
  Container,
  FormControlLabel,
  MenuItem,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useMemo, useState } from "react";

const ALL = "all";
const plain = (value: number) => (value ? currency(value).trim() : "–");
const signed = (value: number) =>
  value ? `${value > 0 ? "+" : "−"} ${currency(Math.abs(value)).trim()}` : "–";

/** Phone screens are narrow: smaller figures and tighter cells keep all columns in view. */
const tableSx = {
  "& td, & th": { px: { xs: 0.75, sm: 2 }, py: { xs: 0.75, sm: 1 }, fontSize: { xs: 11.5, sm: 13.5 } },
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
          <TableRow sx={{ bgcolor: "#FAFAFA", "& td": { fontWeight: 800 } }}>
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

function Heading({ title, hint }: { title: string; hint: string }) {
  return (
    <Box>
      <Typography sx={{ fontWeight: 800, fontSize: { xs: 16, md: 18 }, letterSpacing: -0.3 }}>{title}</Typography>
      <Typography variant="body2" color="text.secondary">
        {hint}
      </Typography>
    </Box>
  );
}

export default function MonthlyPage() {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  const { ensureAllEntries } = useYearContext();
  const loadLedgers = useLoadYearLedgers();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [only, setOnly] = useState(ALL);
  const [lastYear, setLastYear] = useState<InsightBook[] | null>(null);
  const [comparing, setComparing] = useState<"idle" | "loading" | "error">("idle");
  const [sameDays, setSameDays] = useState(true);

  useEffect(() => {
    let live = true;
    setState("loading");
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
        <Skeleton variant="rounded" height={420} />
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
