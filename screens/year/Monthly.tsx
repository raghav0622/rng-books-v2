"use client";

import { EmptyState, PageHeader } from "@/components/PageHeader";
import { BlocksSkeleton } from "@/components/Skeletons";
import { Amount, Box, ButtonBase, Menu, Stack, Typography } from "@/components/ui";
import { useCompanyWatch, useFYWatch } from "@/core";
import { Block, BlockHead, ChipText, chip, chipWords, chips } from "@/core/group/Block";
import { useGroupColours } from "@/core/group/useColours";
import { TwoWalls, type WallSide } from "@/core/group/Wall";
import { figureWidth } from "@/core/group/measure";
import { MonthChart } from "@/core/insights/MonthChart";
import { previousYearOf, toInsightBooks, useLoadYearLedgers } from "@/core/insights/_api";
import { type Flow, type FlowSide, type Scope, type Span, flowOf, inMonths, monthRows, movesOf, spanName } from "@/core/insights/flow";
import { type ComparisonRow, type InsightBook, compareYears, comparisonDates } from "@/core/insights/monthly";
import { useRouter } from "@/core/navigation/useRouter";
import { monthsOfYear } from "@/core/recurring/schedule";
import { StatementPreviewProvider, useStatementPreview } from "@/core/report/StatementPreview";
import { figure, heading } from "@/core/theme/theme";
import { GREEN, GREEN_BAR, RED, RED_BAR, tokens } from "@/core/theme/tokens";
import { alphabetical } from "@/core/utils/sortOrder";
import { useYearContext } from "@/core/year";
import { fireDate, fireDateString } from "@/schema-utils";
import { ArrowDropDown } from "@mui/icons-material";
import { Alert, Button, FormControlLabel, MenuItem, Switch, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { pageRoom } from "@/core/layout/constants";
import { type ReactNode, useEffect, useMemo, useState } from "react";

const Title = ({ children }: { children: ReactNode }) => (
  <Typography component="h2" sx={{ ...heading, fontSize: { xs: 22, md: 26 }, minWidth: 0 }}>
    {children}
  </Typography>
);

/** All accounts, cash and bank as one purse, or a single account. */
function ScopeChoice({ scope, onScope }: { scope: Scope; onScope: (scope: Scope) => void }) {
  const fy = useFYWatch();
  const [from, setFrom] = useState<HTMLElement | null>(null);
  const one = fy.accounts.find((account) => account.id === scope);
  const pick = (next: Scope) => {
    onScope(next);
    setFrom(null);
  };
  return (
    <>
      <ToggleButtonGroup exclusive size="small" aria-label="Whose money" value={one ? "one" : scope} sx={{ width: { xs: "100%", sm: "auto" }, "& > *": { flex: { xs: "1 0 auto", sm: "none" }, px: { xs: 1, sm: 1.75 }, whiteSpace: "nowrap", "@media (max-width: 345px)": { px: 0.75, fontStretch: "78%" } } }}>
        <ToggleButton value="all" onClick={() => pick("all")}>All accounts</ToggleButton>
        <ToggleButton value="cash" onClick={() => pick("cash")}>Cash and bank</ToggleButton>
        <ToggleButton value="one" aria-haspopup="menu" onClick={(event) => setFrom(event.currentTarget)}>
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: { xs: "calc(100vw - 252px)", sm: 220 } }}>{one?.name ?? "One account"}</Box>
          <ArrowDropDown sx={{ fontSize: 20, mr: -0.75 }} />
        </ToggleButton>
      </ToggleButtonGroup>
      <Menu open={!!from} anchorEl={from} onClose={() => setFrom(null)}>
        {alphabetical(fy.accounts).map((account) => (
          <MenuItem key={account.id} selected={account.id === scope} onClick={() => pick(account.id)}>
            {account.name}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

const round = { flexShrink: 0, width: { xs: 18, md: 24 }, height: { xs: 18, md: 24 }, display: "grid", placeItems: "center", borderRadius: "50%", bgcolor: tokens.earth, color: "#fff", fontSize: { xs: 14, md: 18 }, fontWeight: 700, lineHeight: 1 } as const;

/** Size of its figures on a phone. */
const SUM = 20;

/** What there was, what came, what went and what there is, written as a sum. */
function Sum({ flow, balance }: { flow: Flow; /** These accounts hold money, so there was something before and there is something after. */ balance: boolean }) {
  const cells: [sign: string, label: string, value: number, colour: string][] = [
    ["+", "In", flow.in.total, GREEN],
    ["−", "Out", flow.out.total, RED],
    balance ? ["=", "Closing", flow.closing, flow.closing < 0 ? RED : tokens.ink] : ["=", "Left", flow.net, flow.net < 0 ? RED : GREEN],
  ];
  if (balance) cells.unshift(["", "Opening", flow.opening, flow.opening < 0 ? RED : tokens.ink]);
  else cells[0][0] = "";
  // On a small phone, or with crores, the letters get smaller before a figure is cut.
  const widths = cells.map(([, , value]) => figureWidth(value, SUM, undefined, true) + (value < 0 ? SUM * 0.4 : 0));
  const wanted = balance ? 2 * Math.max(...widths) : widths.reduce((all, width) => all + width, 0);
  const fits = `calc((100cqw - ${balance ? 60 : 66}px) * ${(SUM / wanted).toFixed(4)})`;
  return (
    <Box sx={{ containerType: { xs: "inline-size", md: "normal" }, width: { xs: "100%", md: "auto" }, display: { xs: "grid", md: "flex" }, gridTemplateColumns: balance ? "1fr 1fr" : "auto auto auto", justifyContent: { xs: "space-between", md: "flex-start" }, columnGap: { xs: 1, md: 2.5 }, rowGap: 0.75 }}>
      {cells.map(([sign, label, value, colour]) => (
        <Stack key={label} direction="row" alignItems="center" gap={{ xs: 0.75, md: 1.25 }} sx={{ minWidth: 0 }}>
          {sign ? <Box component="span" sx={round}>{sign}</Box> : null}
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.2, color: "text.secondary" }}>{label}</Typography>
            <Typography noWrap sx={{ fontWeight: 750, fontStretch: "78%", fontSize: { xs: `clamp(12px, ${fits}, ${SUM}px)`, md: 25 }, lineHeight: 1.15, letterSpacing: "-0.01em", color: colour }}>
              <Amount value={value} minus />
            </Typography>
          </Box>
        </Stack>
      ))}
    </Box>
  );
}

/** What the difference is made of, when it is more than the daily business. */
const Parts = ({ parts }: { parts: Flow["parts"] }) =>
  parts.length < 2 ? null : (
    <Stack direction={{ xs: "row", lg: "column" }} flexWrap={{ xs: "wrap", lg: "nowrap" }} columnGap={2} sx={{ flexBasis: { xs: "100%", lg: "auto" }, ml: { lg: "auto" }, fontSize: 13, lineHeight: 1.45, color: "text.secondary", "& > span": { display: { lg: "flex" }, justifyContent: "space-between", gap: 2 } }}>
      {parts.map((part) => (
        <span key={part.name}>
          {part.name}{" "}
          <Box component="span" sx={{ ...figure, color: part.net < 0 ? RED : GREEN }}>
            {part.net > 0 ? "+" : ""}
            <Amount value={part.net} minus />
          </Box>
        </span>
      ))}
    </Stack>
  );

const FEW = 8;
/** Height of the line that says how much of the whole a group is. */
const SHARE = 19;

/** One side of the money: the groups it came from or went to, how much of it, and through which books. */
function useSide(side: FlowSide, way: "in" | "out"): WallSide {
  const fy = useFYWatch();
  const colours = useGroupColours();
  const openPreview = useStatementPreview();
  const router = useRouter();
  // Groups of which all books are shown, not only the first few.
  const [opened, setOpened] = useState<string[]>([]);
  const sign = way === "in" ? 1 : -1;
  const blocks = useMemo(
    () =>
      side.groups.map((group) => {
        const books = group.books.length <= FEW + 1 || opened.includes(group.id) ? group.books : group.books.slice(0, FEW);
        const more = group.books.length - books.length;
        const cards = books.map((book) => ({ name: book.name, value: group.books.length > 1 ? book.amount * sign : undefined }));
        return { group, books, more, load: { id: group.id, name: group.name, value: group.amount, between: SHARE, cards: more ? [...cards, { name: `${more} more` }] : cards } };
      }),
    [side, opened, sign]
  );
  const loads = useMemo(() => blocks.map((block) => block.load), [blocks]);
  return {
    title: way === "in" ? (blocks.length ? "Came from" : "Nothing came in") : blocks.length ? "Went to" : "Nothing went out",
    loads,
    draw: (index) => {
      const { group, books, more, load } = blocks[index];
      const share = group.amount / side.total;
      return (
        <Block colour={colours.get(group.id)}>
          <BlockHead name={group.name} value={group.amount} onClick={group.id ? () => openPreview?.({ type: "group", id: group.id }) : undefined} />
          <Box aria-label={`${Math.round(share * 100)} percent`} sx={{ flexShrink: 0, height: SHARE, display: "flex", alignItems: "center", gap: "7px", p: "0 5px 7px", fontSize: 11.5, fontWeight: 600, lineHeight: 1, color: "text.secondary" }}>
            <Box sx={{ flex: 1, height: 5, borderRadius: "3px", bgcolor: "rgba(44,40,36,.07)" }}>
              <Box style={{ width: `max(5px, ${share * 100}%)` }} sx={{ height: 1, borderRadius: "3px", bgcolor: way === "in" ? GREEN_BAR : RED_BAR, transition: "width .3s" }} />
            </Box>
            {share < 0.01 ? "<1" : Math.round(share * 100)}%
          </Box>
          <Box sx={chips}>
            {books.map((book, at) => (
              <ButtonBase
                key={book.id}
                disabled={!book.id}
                onClick={(event) => {
                  if (event.shiftKey || !openPreview) router.push(`/company/${fy.id}/${book.recordType === "account-book" ? "account" : "ledger"}/${book.id}`);
                  else openPreview({ type: "book", id: book.id, recordType: book.recordType });
                }}
                sx={{ ...chip, ...chipWords }}
              >
                <ChipText {...load.cards[at]} />
              </ButtonBase>
            ))}
            {more ? (
              <ButtonBase onClick={() => setOpened([...opened, group.id])} sx={{ ...chip, ...chipWords, bgcolor: "transparent", fontSize: 13, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: "3px" }}>
                {more} more
              </ButtonBase>
            ) : null}
          </Box>
        </Block>
      );
    },
  };
}

const Sides = ({ flow }: { flow: Flow }) => <TwoWalls left={useSide(flow.in, "in")} right={useSide(flow.out, "out")} />;

const MANY = 24;

/** One ledger in both years. */
function Compared({ row, most, before }: { row: ComparisonRow; most: number; before: string }) {
  const more = Math.abs(row.now) - Math.abs(row.before);
  const turned = row.now * row.before < 0;
  const colour = row.change < 0 ? RED : row.change > 0 ? GREEN : tokens.muted;
  return (
    <Box sx={{ minWidth: 0, p: "7px 10px 9px", borderRadius: "14px", bgcolor: tokens.pale, boxShadow: `inset 0 0 0 1px ${tokens.line}` }}>
      <Typography sx={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.2, overflowWrap: "anywhere" }}>{row.name}</Typography>
      <Typography noWrap sx={{ ...figure, fontSize: 16.5, lineHeight: 1.35, color: row.now ? (row.now < 0 ? RED : GREEN) : tokens.faint }}><Amount value={row.now} /></Typography>
      <Box aria-hidden sx={{ display: "grid", gap: "2px", my: "3px" }}>
        {[row.now, row.before].map((value, index) => (
          <Box key={index} style={{ width: `${Math.max(value ? 1.5 : 0, (Math.abs(value) / most) * 100)}%` }} sx={{ height: 5, borderRadius: "0 3px 3px 0", bgcolor: index ? tokens.lineStrong : value < 0 ? RED_BAR : GREEN_BAR }} />
        ))}
      </Box>
      <Typography noWrap sx={{ fontSize: 12.5, lineHeight: 1.35, color: "text.secondary" }}>{before} <Box component="span" sx={figure}><Amount value={row.before} /></Box></Typography>
      <Typography sx={{ fontSize: 12.5, lineHeight: 1.35, fontWeight: 600, color: colour }}>
        {!row.before ? "New this year" : !row.now ? "Nothing this year" : (
          <>
            <Amount value={turned ? row.change : more} /> {turned ? "apart" : more > 0 ? "more" : more < 0 ? "less" : "apart"}
            {`, ${Math.round((Math.abs(row.change) / Math.abs(row.before)) * 100)}%`}
          </>
        )}
      </Typography>
    </Box>
  );
}

/** This year against the last, for the same months. Last year is read only when it is asked for. */
function AgainstLastYear({ span }: { span: Span | null }) {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  const loadLedgers = useLoadYearLedgers();
  const [lastYear, setLastYear] = useState<InsightBook[] | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [sameDays, setSameDays] = useState(true);
  const [all, setAll] = useState(false);

  const previous = previousYearOf(company.fy ?? [], fy.fyStart);
  const back = previous ? fireDate(fy.fyStart).getFullYear() - fireDate(previous.fyStart).getFullYear() : 1;
  const dates = comparisonDates(fireDate(fy.fyStart), fireDate(fy.fyEnd));
  const day = dates?.now.toDateString();
  const ledgers = useMemo(() => toInsightBooks(fy.ledgers, fy.groups), [fy.ledgers, fy.groups]);
  const rows = useMemo(
    () => (lastYear ? compareYears(inMonths(ledgers, span), inMonths(lastYear, span, back), sameDays && dates ? dates : {}) : []),
    // The dates only change from one day to the next.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ledgers, lastYear, span, back, sameDays, day]
  );
  const most = Math.max(1, ...rows.map((row) => Math.max(Math.abs(row.now), Math.abs(row.before))));

  const compare = async () => {
    if (!previous) return;
    setState("loading");
    try {
      setLastYear(await loadLedgers(previous.id));
      setState("idle");
    } catch {
      setState("error");
    }
  };

  return (
    <Box component="section" sx={{ mt: { xs: 0.5, md: 1 } }}>
      <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={1.5} rowGap={0.5} sx={{ mb: 0.75, pl: 0.5 }}>
        <Title>Against last year</Title>
        {!previous ? (
          <Typography variant="body2" color="text.secondary">This company has no earlier year to compare with.</Typography>
        ) : !lastYear ? (
          <Button size="small" variant="outlined" onClick={compare} disabled={state === "loading"}>
            {state === "loading" ? "Loading…" : `Compare with ${previous.name}`}
          </Button>
        ) : dates ? (
          <FormControlLabel
            control={<Switch size="small" checked={sameDays} onChange={(event) => setSameDays(event.target.checked)} />}
            label={<Typography variant="body2">Same days only, up to {fireDateString(dates.now)} and {fireDateString(dates.before)}</Typography>}
            sx={{ mr: 0 }}
          />
        ) : null}
      </Stack>
      {state === "error" && previous ? <Alert severity="error">{previous.name} could not be loaded. Try again.</Alert> : null}
      {!lastYear ? null : rows.length ? (
        <>
          <Box sx={{ display: "grid", gap: "6px", gridTemplateColumns: { xs: "repeat(auto-fill, minmax(144px, 1fr))", md: "repeat(auto-fill, minmax(190px, 1fr))" } }}>
            {(all ? rows : rows.slice(0, MANY)).map((row) => (
              <Compared key={row.id} row={row} most={most} before={previous?.name ?? ""} />
            ))}
          </Box>
          {rows.length > MANY && !all ? (
            <Button variant="outlined" size="small" onClick={() => setAll(true)} sx={{ mt: 1 }}>Show all {rows.length} ledgers</Button>
          ) : null}
        </>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ pl: 0.5 }}>No ledger has entries in either year for these months.</Typography>
      )}
    </Box>
  );
}

const HINT = {
  all: "Moves between your own accounts are left out.",
  cash: "Cash and bank as one purse, moves between them left out.",
  one: "This account alone, with its transfers.",
};

export default function MonthlyPage() {
  const fy = useFYWatch();
  const { ensureAllEntries, entriesReady } = useYearContext();
  const [state, setState] = useState<"loading" | "ready" | "error">(entriesReady ? "ready" : "loading");
  const [attempt, setAttempt] = useState(0);
  const [wanted, setScope] = useState<Scope>("all");
  const [span, setSpan] = useState<Span | null>(null);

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

  // An account that was deleted meanwhile is not looked at any more.
  const single = wanted !== "all" && wanted !== "cash";
  const scope = single && !fy.accounts.some((account) => account.id === wanted) ? "all" : wanted;

  const months = useMemo(() => monthsOfYear(fireDate(fy.fyStart), fireDate(fy.fyEnd)), [fy.fyStart, fy.fyEnd]);
  const moves = useMemo(() => movesOf(fy.accounts, fy.groups, scope), [fy.accounts, fy.groups, scope]);
  const rows = useMemo(() => monthRows(moves, months), [moves, months]);
  const flow = useMemo(() => flowOf(moves, fy, span), [moves, fy, span]);

  const name = spanName(span, months);

  return (
    <StatementPreviewProvider>
      <Box sx={pageRoom}>
        <PageHeader title="Monthly" subtitle="Money in and out" />
        {state === "error" ? (
          <EmptyState title="The entries could not be loaded" action={<Button variant="contained" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}>
            Check the connection and try again.
          </EmptyState>
        ) : state === "loading" ? (
          <BlocksSkeleton />
        ) : (
          <Stack gap={{ xs: 1, md: 1.25 }}>
            <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={1.5} rowGap={0.5}>
              <ScopeChoice scope={scope} onScope={setScope} />
              <Typography sx={{ fontSize: 13, lineHeight: 1.35, color: "text.secondary", px: 0.5 }}>{HINT[scope === "all" ? "all" : scope === "cash" ? "cash" : "one"]}</Typography>
            </Stack>

            {moves.months.size ? (
              <>
                <MonthChart rows={rows} span={span} onSpan={setSpan} />

                <Stack component="section" aria-label={name} direction="row" flexWrap="wrap" alignItems="center" columnGap={4} rowGap={0.75} sx={{ px: { xs: 1.25, md: 1.75 }, py: { xs: 1, md: 1.25 }, borderRadius: "18px", bgcolor: tokens.glow }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.5} sx={{ width: { xs: "100%", md: "auto" }, minWidth: { md: 220 }, minHeight: 36 }}>
                    <Title>{name}</Title>
                    {span ? <Button size="small" variant="contained" color="secondary" onClick={() => setSpan(null)} sx={{ bgcolor: "#fff", flexShrink: 0 }}>Whole year</Button> : null}
                  </Stack>
                  <Sum flow={flow} balance={scope !== "all"} />
                  <Parts parts={flow.parts} />
                </Stack>

                <Sides flow={flow} />
              </>
            ) : (
              <EmptyState title="Nothing came in or went out yet">Post an entry, and its month shows here: what came in, what went out, and for what.</EmptyState>
            )}

            <AgainstLastYear span={span} />
          </Stack>
        )}
      </Box>
    </StatementPreviewProvider>
  );
}
