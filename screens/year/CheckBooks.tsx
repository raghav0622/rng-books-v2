"use client";

import { BlocksSkeleton } from "@/components/Skeletons";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { useCompanyWatch, useFYWatch } from "@/core";
import { RecoverEntries } from "@/core/backup/RecoverEntries";
import { settle } from "@/core/book/masonry";
import { Block, BlockTitle } from "@/core/group/Block";
import type { Colour } from "@/core/group/colours";
import { useRoom } from "@/core/group/Wall";
import { previousYearOf, useLoadYearAccountBalances } from "@/core/insights/_api";
import { ageBalance } from "@/core/insights/ageing";
import { CheckLines, MAX_INFO, MAX_ITEMS, type NoteActions, TickAll, small } from "@/core/insights/CheckLines";
import { CHECKS, type CheckItem, type Finding, cashSections, openingMismatches, runChecks } from "@/core/insights/checks";
import { MUST_FIX, noteId, splitFine } from "@/core/insights/checkNotes";
import { bookKind } from "@/core/insights/classify";
import { pageRoom } from "@/core/layout/constants";
import { GREEN_LIGHT, RED_LIGHT, aboveEdge, figure, heading, tokens } from "@/core/theme/theme";
import { useYearContext } from "@/core/year";
import { fireDate } from "@/schema-utils";
import { CheckCircle, CheckRounded, ErrorOutline, InfoOutlined } from "@mui/icons-material";
import { Alert, Button } from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import { Fragment, ReactNode, useEffect, useMemo, useRef, useState } from "react";

const GAP = 6;
/** Something to put right stands on a light red. */
const TO_FIX: Colour = { c: RED_LIGHT, on: tokens.ink, tint: "#fff" };
const ALL_WELL: Colour = { ...TO_FIX, c: GREEN_LIGHT };

const Count = ({ children }: { children: ReactNode }) => <Typography component="span" sx={{ ...figure, fontSize: 17, lineHeight: 1.2, color: "text.secondary" }}>{children}</Typography>;
const Words = ({ children }: { children: ReactNode }) => <Typography sx={{ px: "5px", pb: 0.9, fontSize: 13, lineHeight: 1.4, color: tokens.inkSoft }}>{children}</Typography>;

function Found({ finding, base, actions }: { finding: Finding; base: string; actions: NoteActions }) {
  const warn = finding.level === "warn";
  return (
    <Block colour={warn ? TO_FIX : undefined} aria-label={finding.title}>
      <BlockTitle
        before={
          <>
            <TickAll finding={finding} actions={actions} />
            {warn ? <ErrorOutline titleAccess="To fix" sx={{ color: "error.main", fontSize: 19 }} /> : null}
          </>
        }
        end={<Count>{finding.items.length}</Count>}
      >
        {finding.title}
      </BlockTitle>
      <Words>{finding.why}</Words>
      <CheckLines items={finding.items} base={base} check={finding.id} actions={actions} max={warn ? MAX_ITEMS : MAX_INFO} />
    </Block>
  );
}

/** What was marked fine, closed until asked for. */
function MarkedFine({ findings, base, actions }: { findings: Finding[]; base: string; actions: NoteActions }) {
  const [open, setOpen] = useState(false);
  const count = findings.reduce((sum, finding) => sum + finding.items.length, 0);
  return (
    <Block aria-label="Marked fine by you">
      <BlockTitle open={open} onClick={() => setOpen((value) => !value)} before={<CheckCircle sx={{ color: "success.main", fontSize: 19 }} />} end={<Count>{count}</Count>}>
        Marked fine by you
      </BlockTitle>
      {open
        ? findings.map((finding) => (
            <Box key={finding.id} sx={{ mt: 0.75 }}>
              <Stack direction="row" alignItems="center" gap={0.75} sx={{ px: "5px", pb: 0.5 }}>
                <TickAll finding={finding} actions={actions} />
                <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: tokens.inkSoft }}>{finding.title}</Typography>
              </Stack>
              <CheckLines items={finding.items} base={base} check={finding.id} actions={actions} />
            </Box>
          ))
        : null}
    </Block>
  );
}

/** One thing to do before the year is closed. Short ones stand beside each other. */
function Step({ ok, title, children }: { ok: boolean | null; title: string; children?: ReactNode }) {
  const Icon = ok === null ? InfoOutlined : ok ? CheckCircle : ErrorOutline;
  return (
    <Box sx={{ flex: children ? "1 1 100%" : "1 1 auto", minWidth: 0, p: "7px 10px", borderRadius: "11px", bgcolor: "#fff" }}>
      <Stack direction="row" alignItems="center" gap={0.75}>
        <Icon titleAccess={ok === null ? "Not checked" : ok ? "Done" : "To do"} sx={{ color: ok === null ? "text.disabled" : ok ? "success.main" : "error.main", fontSize: 18, flexShrink: 0 }} />
        <Typography sx={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.3 }}>{title}</Typography>
      </Stack>
      {children ? <Box sx={{ mt: 0.25, fontSize: 13, lineHeight: 1.4, color: "text.secondary" }}>{children}</Box> : null}
    </Box>
  );
}

/** About how high a block of a check is in a column of this width. */
function heightOf({ why, items, level }: Finding, width: number) {
  const lines = (text = "", size = 13) => Math.ceil((text.length * size * 0.52) / (width - 40));
  return 60 + lines(why) * 18 + items.slice(0, level === "warn" ? MAX_ITEMS : MAX_INFO).reduce((sum, item) => sum + 54 + lines(item.label, 14) * 18 + lines(item.detail) * 18 + ((item.entries?.length ?? 0) > 1 ? item.entries!.length * 48 : 0), 0);
}

export default function CheckBooksPage() {
  const fy = useFYWatch();
  const company = useCompanyWatch();
  const { ensureVouchers, mutate, vouchersReady } = useYearContext();
  const loadBalances = useLoadYearAccountBalances();
  const [state, setState] = useState<"loading" | "ready" | "error">(vouchersReady ? "ready" : "loading");
  const [attempt, setAttempt] = useState(0);
  const [openings, setOpenings] = useState<"idle" | "loading" | "error" | CheckItem[]>("idle");

  useEffect(() => {
    let live = true;
    setState((now) => (now === "ready" ? now : "loading"));
    ensureVouchers().then(
      () => live && setState("ready"),
      () => live && setState("error")
    );
    return () => {
      live = false;
    };
  }, [ensureVouchers, attempt]);

  const result = useMemo(
    () =>
      state === "ready"
        ? runChecks(fy.accounts as never, fy.ledgers as never, fy.groups, new Date(), { start: fireDate(fy.fyStart), end: fireDate(fy.fyEnd) }, fy.transactions as never, {
            capital: fy.capitalBackForward ?? 0,
            pan: company.panCard,
            recurring: company.recurring,
            ids: fy.transactionIds,
          })
        : null,
    [state, fy.accounts, fy.ledgers, fy.groups, fy.fyStart, fy.fyEnd, fy.transactions, fy.capitalBackForward, fy.transactionIds, company.panCard, company.recurring]
  );
  const findings = useMemo(() => result?.findings ?? [], [result]);
  const { open, fine } = useMemo(() => splitFine(findings, fy.checkNotes ?? []), [findings, fy.checkNotes]);
  const has = (id: string) => open.some((finding) => finding.id === id);
  const [allPassed, setAllPassed] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const notes = useMemo(() => new Map((fy.checkNotes ?? []).map((note) => [note.id, note])), [fy.checkNotes]);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  // Every line that can be marked, open or fine. Only these count as ticked.
  const lines = useMemo(
    () => findings.filter((finding) => !MUST_FIX.has(finding.id)).flatMap((finding) => finding.items.map((item) => ({ id: noteId(finding.id, item), item }))),
    [findings]
  );
  const chosen = lines.filter((line) => ticked.has(line.id));
  const openIds = open.filter((finding) => !MUST_FIX.has(finding.id)).flatMap((finding) => finding.items.map((item) => noteId(finding.id, item)));
  const pick = (ids: string[], on: boolean) =>
    setTicked((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
      return next;
    });
  const saveLines = (rows: { id: string; item: CheckItem }[], change: { fine?: boolean; comment?: string }) => {
      setNoteError(null);
      const at = Date.now();
      return mutate((draft) =>
        draft.setCheckNotes(
          rows.map(({ id, item }) => {
            const sign = item.sign ?? "";
            const old = notes.get(id);
            // A tick given to how the line stood before does not carry over.
            const wasFine = !!old?.fine && old.sign === sign;
            return { id, sign, at, fine: change.fine ?? wasFine, comment: change.comment ?? old?.comment };
          })
        )
      ).catch((error) => setNoteError(error instanceof Error ? error.message : "Not saved. Try again."));
  };
  const markChosen = (fine: boolean) => {
    void saveLines(chosen, { fine });
    setTicked(new Set());
  };
  const actions: NoteActions = {
    notes,
    save: (check, items, change) => void saveLines(items.map((item) => ({ id: noteId(check, item), item })), change),
    picked: ticked,
    pick,
  };
  const oldDues = useMemo(() => {
    const end = fireDate(fy.fyEnd);
    const asOf = new Date() < end ? new Date() : end;
    return fy.accounts
      .filter((book) => bookKind(book, fy.groups) === "debtors")
      .map((book): CheckItem => ({ label: book.name, bookId: book.id, kind: "account", amount: ageBalance(book.transactions as never, asOf).buckets[3] }))
      .filter((item) => (item.amount ?? 0) > 0);
  }, [fy.accounts, fy.groups, fy.fyEnd]);
  const previous = previousYearOf(company.fy ?? [], fy.fyStart);
  const base = `/company/${fy.id}`;
  const law = cashSections(fireDate(fy.fyStart));

  const compareOpenings = async () => {
    if (!previous) return;
    setOpenings("loading");
    try {
      setOpenings(openingMismatches(fy.accounts as never, await loadBalances(previous.id)));
    } catch {
      setOpenings("error");
    }
  };

  const warnings = open.filter((finding) => finding.level === "warn");
  const passed = CHECKS.filter((check) => !findings.some((finding) => finding.id === check.id));
  const infos = open.filter((finding) => finding.level === "info");

  const { ref, width } = useRoom();
  const columns = width >= 1440 ? 4 : width >= 900 ? 3 : width >= 540 ? 2 : 1;
  const column = (width - GAP * (columns - 1)) / columns;
  // A block stays where it is while others grow, are marked fine and go; kept for each number of columns.
  const kept = useRef(new Map<number, Map<string, number>>()).current;
  if (!kept.has(columns)) kept.set(columns, new Map());
  const places = kept.get(columns)!;

  const blocks: { id: string; height: number; draw: () => ReactNode }[] = [
    ...[...warnings, ...infos].map((finding) => ({ id: finding.id, height: heightOf(finding, column), draw: () => <Found finding={finding} base={base} actions={actions} /> })),
  ];
  if (!warnings.length)
    blocks.unshift({
      id: "clean",
      height: 80,
      draw: () => (
        <Block colour={ALL_WELL} aria-label="Nothing to fix">
          <Stack direction="row" gap={1} alignItems="center" sx={{ p: "4px 5px" }}>
            <CheckCircle sx={{ color: "success.main", fontSize: 24 }} />
            <Typography sx={{ fontSize: 14, lineHeight: 1.4 }}>{fine.length ? "Everything left was marked fine by you." : "Dr and Cr agree, no suspense, no negative cash, no cash over the tax limits, no repeats."}</Typography>
          </Stack>
        </Block>
      ),
    });
  if (fine.length) blocks.push({ id: "fine", height: 46, draw: () => <MarkedFine findings={fine} base={base} actions={actions} /> });
  const closing = {
    id: "closing",
    height: column < 330 ? 760 : 620,
    draw: () => (
      <Block aria-label="Before closing the year">
        <BlockTitle>Before closing the year</BlockTitle>
        <Words>Clear these or mark them fine, then lock the year from ⋮ on the companies page. The next year can start only after that.</Words>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
          <Step ok={!["one-sided", "balance", "lost", "no-record", "running-balance", "line-twice", "month-agrees"].some(has)} title="Dr and Cr agree in every book" />
          <Step ok={!["balance-sheet", "group-gone", "group-total"].some(has)} title="Balance Sheet agrees" />
          <Step ok={!has("outside-year")} title="Every date is in this year" />
          <Step ok={!has("opening-twice")} title="One opening balance in each book" />
          <Step ok={!has("suspense")} title="Suspense is zero" />
          <Step ok={!has("negative-cash")} title="Cash and bank never below zero" />
          <Step ok={!has("wrong-side")} title="Every balance on its usual side" />
          <Step ok={!has("duplicates") && !has("same-reference")} title="No entry posted twice" />
          <Step ok={!has("depreciation")} title="Depreciation posted" />
          <Step ok={!["cash-40a3", "cash-split", "cash-asset", "cash-loan", "cash-loan-parts", "cash-269st", "cash-receipt-parts"].some(has)} title="Cash within the tax limits">
            s.{law.expense} expense over ₹10,000, s.{law.taken} and {law.repaid} loans of ₹20,000, s.{law.received} receipt of ₹2 lakh
          </Step>
          <Step ok={null} title="Bank accounts matched with statements">
            Open each bank account and press Match bank with the last statement.
          </Step>
          <Step ok={oldDues.length === 0} title="Old dues followed up">
            {oldDues.length ? (
              <>
                Unpaid for over 90 days:
                <Box sx={{ mx: "-10px", color: "text.primary" }}><CheckLines items={oldDues} base={base} /></Box>
              </>
            ) : (
              "Nobody owes you for over 90 days."
            )}
          </Step>
          <Step ok={Array.isArray(openings) ? openings.length === 0 : null} title="Openings match last year's closing">
            {!previous ? (
              "This is the first year here."
            ) : Array.isArray(openings) ? (
              openings.length ? <Box sx={{ mx: "-10px", color: "text.primary" }}><CheckLines items={openings} base={base} /></Box> : `All accounts match FY ${previous.name}.`
            ) : (
              <Button variant="outlined" onClick={compareOpenings} disabled={openings === "loading"} sx={{ ...small, mt: 0.5 }}>
                {openings === "loading" ? "Reading…" : openings === "error" ? "Could not read. Try again" : `Compare with FY ${previous.name}`}
              </Button>
            )}
          </Step>
        </Box>
      </Block>
    ),
  };
  const back = { id: "back", height: 130, draw: () => <RecoverEntries /> };
  const wide = columns > 2;
  const few = wide ? passed.length : MAX_ITEMS;
  const nothing = {
    id: "passed",
    height: 330,
    draw: () => (
      <Block aria-label="Rules with nothing found">
        <BlockTitle end={<Count>{passed.length} of {CHECKS.length}</Count>}>Rules with nothing found</BlockTitle>
        <Box sx={{ columnWidth: 160, columnGap: 1.25, px: "5px", pt: 0.25 }}>
          {(allPassed ? passed : passed.slice(0, few)).map((check) => (
            <Stack key={check.id} direction="row" gap={0.5} sx={{ breakInside: "avoid", pb: 0.5 }}>
              <CheckRounded sx={{ color: "success.main", fontSize: 15, mt: "1px", flexShrink: 0 }} />
              <Typography sx={{ fontSize: 12.5, lineHeight: 1.35, color: tokens.inkSoft }}>{check.label}</Typography>
            </Stack>
          ))}
        </Box>
        {passed.length > few ? (
          <Button onClick={() => setAllPassed((value) => !value)} sx={{ ...small, mt: 0.25, bgcolor: "rgba(255,255,255,.6)" }}>
            {allPassed ? "Show fewer" : `Show all ${passed.length}`}
          </Button>
        ) : null}
      </Block>
    ),
  };
  // What is found comes first. Where there is room for it, the list for the year's end has a column of its own
  // and the rules with nothing found stand below the others from side to side.
  const aside = [closing, back];
  const rest = passed.length ? [nothing] : [];
  const drawn = (shared: (typeof blocks)[]) => (
    <Box sx={{ display: "flex", gap: `${GAP}px` }}>
      {shared.map((own, index) => (
        // The last block of each column reaches down to where the longest column ends.
        <Box key={index} sx={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: `${GAP}px`, "&& > *": { flex: "0 0 auto" }, "&& > :last-child": { flexGrow: 1 } }}>
          {own.map((block) => <Fragment key={block.id}>{block.draw()}</Fragment>)}
        </Box>
      ))}
    </Box>
  );

  return (
    <Box sx={pageRoom}>
      <PageHeader title="Check books" subtitle="Mistakes worth a second look, and a checklist before closing the year" />
      {state === "error" ? (
        <EmptyState title="The entries could not be loaded" action={<Button variant="contained" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}>
          Check the connection and try again.
        </EmptyState>
      ) : state === "loading" ? (
        <BlocksSkeleton />
      ) : (
        <Box ref={ref}>
          <Stack direction="row" alignItems="center" columnGap={1.25} rowGap={0.25} sx={{ px: 0.5, mb: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0, display: { md: "flex" }, alignItems: "baseline", columnGap: 1.5 }}>
              <Typography component="h2" sx={{ ...heading, fontSize: { xs: 24, md: 28 }, color: warnings.length ? "error.main" : "success.main" }}>
                {warnings.length ? `${warnings.length} ${warnings.length === 1 ? "thing" : "things"} to fix` : "Nothing to fix"}
              </Typography>
              {result ? (
                <Typography sx={{ fontSize: 13, lineHeight: 1.35, color: "text.secondary" }}>
                  {result.made.toLocaleString("en-IN")} checks: {CHECKS.length} rules on {result.books} books, {result.groups} groups, {result.months} months
                </Typography>
              ) : null}
            </Box>
            {openIds.length > 1 ? (
              <Button variant="outlined" size="small" onClick={() => pick(openIds, true)} sx={{ flexShrink: 0, whiteSpace: "nowrap" }}>
                Select all {openIds.length}
              </Button>
            ) : null}
          </Stack>
          {noteError ? <Alert severity="error" onClose={() => setNoteError(null)} sx={{ mb: 1 }}>{noteError}</Alert> : null}
          {wide ? (
            <Box sx={{ display: "grid", gridTemplateColumns: `minmax(0, ${width - column - GAP}fr) minmax(0, ${column}fr)`, gap: `${GAP}px`, alignItems: "start" }}>
              <Box sx={{ display: "grid", gap: `${GAP}px` }}>
                {drawn(settle(blocks, columns - 1, places))}
                {rest.length ? nothing.draw() : null}
              </Box>
              {drawn([aside])}
            </Box>
          ) : (
            drawn(settle([...blocks, ...aside, ...rest], columns, places))
          )}
          {chosen.length ? (
            <Stack
              direction="row"
              alignItems="center"
              gap={0.75}
              role="region"
              aria-label="Selected lines"
              sx={{ position: "sticky", bottom: aboveEdge, zIndex: 5, width: "fit-content", mx: "auto", mt: 1, pl: 2, pr: 1, py: 0.75, borderRadius: 99, bgcolor: "#fff", boxShadow: tokens.shadowLg }}
            >
              <Typography noWrap sx={{ fontWeight: 700, fontSize: 14 }}>{chosen.length} selected</Typography>
              <Button size="small" variant="contained" onClick={() => markChosen(true)}>Fine</Button>
              <Button size="small" variant="outlined" onClick={() => markChosen(false)}>Not fine</Button>
              <Button size="small" onClick={() => setTicked(new Set())}>Clear</Button>
            </Stack>
          ) : null}
        </Box>
      )}
    </Box>
  );
}
