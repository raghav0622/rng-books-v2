"use client";

import { ListSkeleton } from "@/components/Skeletons";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { EntryActions, useCompanyWatch, useFYWatch } from "@/core";
import { previousYearOf, useLoadYearAccountBalances } from "@/core/insights/_api";
import { CHECKS, CheckItem, Finding, cashSections, openingMismatches, runChecks } from "@/core/insights/checks";
import { CheckNote, MUST_FIX, noteId, splitFine } from "@/core/insights/checkNotes";
import { RecoverEntries } from "@/core/backup/RecoverEntries";
import { bookKind } from "@/core/insights/classify";
import { ageBalance } from "@/core/insights/ageing";
import type { BookEntry } from "@/core/voucher/_schema";
import { useYearContext } from "@/core/year";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import { ChatBubbleOutlineRounded, CheckCircle, CheckRounded, ErrorOutline, InfoOutlined, UndoRounded } from "@mui/icons-material";
import { Alert, Button, Checkbox, Container, Link as MuiLink, TextField, useMediaQuery } from "@mui/material";
import { Box, IconButton, Stack, Tip, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { ReactNode, useEffect, useMemo, useState } from "react";

const MAX_ITEMS = 12;
/** The page has many cards: those that are only "good to look at" start short. */
const MAX_INFO = 4;

type NoteActions = {
  notes: Map<string, CheckNote>;
  save: (check: string, items: CheckItem[], change: { fine?: boolean; comment?: string }) => void;
  /** Note ids ticked to be marked together. */
  picked: Set<string>;
  pick: (ids: string[], on: boolean) => void;
};

/** The box stands at the edge of the text; on phones it is easier to hit. */
const TICK = { p: { xs: 1, sm: 0.25 }, ml: { xs: -1, sm: -0.5 }, mr: { xs: -0.5, sm: 0 }, color: "#A69D8F" };
/** On phones a button says what it does; on wide screens a pointer finds out by staying on it. */
const NOTE_BUTTON = {
  minWidth: 0,
  px: { xs: 1.25, sm: 1 },
  py: 0,
  my: 0.25,
  height: 26,
  fontSize: { xs: 13.5, sm: 12.5 },
  borderColor: "#E6E2DA",
  "& .MuiButton-startIcon": { mr: 0.5, ml: 0 },
};

/** The entries behind one line, each to compare, open or delete. */
function Pair({ entries }: { entries: BookEntry[] }) {
  const fy = useFYWatch();
  const name = (id?: string | null) => [...fy.accounts, ...fy.ledgers].find((book) => book.id === id)?.name;
  return (
    <Box sx={{ border: "1px solid #E6E2DA", borderRadius: 2, mb: 0.75, overflow: "hidden" }}>
      {entries.map((entry, index) => {
        const books = [name(entry.primaryBook), name(entry.secondaryBook)].filter(Boolean).join(" ↔ ");
        const more = [entry.particular || "No narration", entry.reference ? `Ref ${entry.reference}` : ""].filter(Boolean).join(" · ");
        return (
          <Stack
            key={entry.id}
            data-entry-row
            tabIndex={0}
            aria-label={`Entry ${index + 1} of ${entries.length}, ${books}`}
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ px: 1, py: 0.25, fontSize: { xs: 13.5, sm: 13 }, bgcolor: "#FAF9F7", "& + &": { borderTop: "1px solid #E6E2DA" }, "&:hover": { bgcolor: "#F5F3EF" } }}
          >
            <Box sx={{ color: "text.secondary", fontWeight: 700 }}>{index + 1}</Box>
            <Box sx={{ minWidth: 0, flex: 1, overflowWrap: "anywhere" }}>
              {fireDateString(entry.date)} · {books}
              <Box component="span" sx={{ color: "text.secondary" }}> · {more}</Box>
            </Box>
            <Box sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>
              {currency(entry.amount).trim()} {entry.type === "CR" ? "Cr" : "Dr"}
            </Box>
            <EntryActions entry={entry} />
          </Stack>
        );
      })}
    </Box>
  );
}

function Items({ items, base, check, actions, max = MAX_ITEMS }: { items: CheckItem[]; base: string; check?: string; actions?: NoteActions; max?: number }) {
  const phone = useMediaQuery("(max-width:599.95px)", { noSsr: true });
  const [all, setAll] = useState(false);
  const [writing, setWriting] = useState<string | null>(null);
  const [text, setText] = useState("");
  const shown = all ? items : items.slice(0, max);
  return (
    <Box>
      {shown.map((item, index) => {
        const id = check ? noteId(check, item) : "";
        const note = actions?.notes.get(id);
        const fine = !!note?.fine && note.sign === (item.sign ?? "");
        const several = (item.entries?.length ?? 0) > 1 ? (item.entries as BookEntry[]) : null;
        const single = several ? undefined : item.entry;
        const startWriting = () => {
          setText(note?.comment ?? "");
          setWriting(id);
        };
        const keep = (change: { fine?: boolean }) => {
          if (check) actions?.save(check, [item], { comment: text, ...change });
          setWriting(null);
        };
        return (
          <Box key={item.key ?? item.label + index} sx={{ "& + &": { borderTop: "1px solid #F5F3EF" } }}>
            <Stack
              // With an entry behind it, a click on the row opens it to fix.
              {...(single ? { "data-entry-row": true, tabIndex: 0, "aria-label": item.label } : {})}
              direction="row"
              columnGap={1}
              alignItems="center"
              // Phones: the buttons get a line of their own under the text.
              flexWrap={{ xs: "wrap", sm: "nowrap" }}
              sx={{ py: { xs: 0.75, sm: single || actions ? 0.1 : 0.4 }, minHeight: 28, fontSize: { xs: 14, sm: 13.5 }, "&[data-entry-row]:hover": { bgcolor: { sm: "#F5F3EF" } } }}
            >
              {actions && check && items.length > 1 && !MUST_FIX.has(check) ? (
                <Checkbox size="small" checked={actions.picked.has(id)} onChange={(event) => actions.pick([id], event.target.checked)} inputProps={{ "aria-label": `Select ${item.label}` }} sx={TICK} />
              ) : null}
              <Box sx={{ minWidth: 0, flex: 1 }}>
                {item.bookId && item.kind ? (
                  <MuiLink component={Link} href={`${base}/${item.kind}/${item.bookId}`} underline="hover" color="inherit" sx={{ fontWeight: 600 }}>
                    {item.label}
                  </MuiLink>
                ) : (
                  <Box component="span" sx={{ fontWeight: 600 }}>
                    {item.label}
                  </Box>
                )}
                {item.detail ? (
                  <Box component="span" sx={{ color: "text.secondary" }}>
                    {" · "}
                    {item.detail}
                  </Box>
                ) : null}
              </Box>
              {item.amount !== undefined ? (
                <Box sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{currency(Math.abs(item.amount)).trim()}</Box>
              ) : null}
              {actions && check ? (
                <Stack direction="row" alignItems="center" sx={{ flexShrink: 0, width: { xs: "100%", sm: "auto" }, gap: { xs: 0.75, sm: 0 }, mt: { xs: 0.5, sm: 0 }, color: "text.secondary", "& .MuiIconButton-root": { color: "inherit" } }}>
                  {MUST_FIX.has(check) ? null : (
                    <Tip title={fine ? "Not fine, show it again" : "Mark fine"}>
                      <Button
                        size="small"
                        color="inherit"
                        variant="outlined"
                        aria-label={fine ? "Not fine, show it again" : "Mark fine"}
                        onClick={() => actions.save(check, [item], { fine: !fine })}
                        startIcon={fine ? <UndoRounded /> : <CheckRounded />}
                        sx={NOTE_BUTTON}
                      >
                        {fine ? "Undo" : phone ? "Mark fine" : "Fine"}
                      </Button>
                    </Tip>
                  )}
                  <Tip title={note?.comment ? "Change comment" : "Comment"}>
                    {phone ? (
                      <Button size="small" color="inherit" variant="outlined" startIcon={<ChatBubbleOutlineRounded />} onClick={startWriting} sx={NOTE_BUTTON}>
                        {note?.comment ? "Change comment" : "Comment"}
                      </Button>
                    ) : (
                      <IconButton size="small" aria-label={note?.comment ? "Change comment" : "Comment"} onClick={startWriting}>
                        <ChatBubbleOutlineRounded fontSize="inherit" />
                      </IconButton>
                    )}
                  </Tip>
                  {single ? (
                    <Box sx={{ display: "flex", ml: { xs: "auto", sm: 0 }, mr: { xs: -1, sm: 0 } }}>
                      <EntryActions entry={single as BookEntry} />
                    </Box>
                  ) : null}
                </Stack>
              ) : null}
            </Stack>
            {several ? <Pair entries={several} /> : null}
            {writing === id && check ? (
              <Box
                component="form"
                onSubmit={(event) => {
                  event.preventDefault();
                  keep({});
                }}
                sx={{ pt: 0.5, pb: 1 }}
              >
                <TextField
                  autoFocus
                  fullWidth
                  size="small"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Escape") return;
                    event.stopPropagation();
                    setWriting(null);
                  }}
                  placeholder="Why is it so, or what is left to do"
                  inputProps={{ "aria-label": "Comment", maxLength: 300 }}
                />
                <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}>
                  <Button type="submit" size="small" variant="contained">
                    Save
                  </Button>
                  {fine || MUST_FIX.has(check) ? null : (
                    <Button size="small" variant="outlined" onClick={() => keep({ fine: true })}>
                      Save and mark fine
                    </Button>
                  )}
                  <Button size="small" color="inherit" onClick={() => setWriting(null)}>
                    Cancel
                  </Button>
                </Stack>
              </Box>
            ) : note?.comment ? (
              <Box sx={{ fontSize: 13, color: "text.secondary", borderLeft: 2, borderColor: "#D5CFC3", pl: 1, mb: 0.75, overflowWrap: "anywhere" }}>
                {note.comment}
              </Box>
            ) : null}
          </Box>
        );
      })}
      {items.length > max ? (
        <Button size="small" onClick={() => setAll((value) => !value)} sx={{ mt: 0.5 }}>
          {all ? "Show fewer" : `Show all ${items.length}`}
        </Button>
      ) : null}
    </Box>
  );
}

/** Ticks every line of a check. */
function TickAll({ finding, actions }: { finding: Finding; actions: NoteActions }) {
  if (MUST_FIX.has(finding.id)) return null;
  const ids = finding.items.map((item) => noteId(finding.id, item));
  const count = ids.filter((id) => actions.picked.has(id)).length;
  return (
    <Checkbox
      size="small"
      checked={count === ids.length}
      indeterminate={count > 0 && count < ids.length}
      onChange={() => actions.pick(ids, count < ids.length)}
      inputProps={{ "aria-label": `Select all: ${finding.title}` }}
      sx={TICK}
    />
  );
}

function FindingCard({ finding, base, actions }: { finding: Finding; base: string; actions: NoteActions }) {
  const warn = finding.level === "warn";
  return (
    <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: warn ? "#EBC8C0" : "divider", borderRadius: 3, px: { xs: 1.5, md: 2 }, py: 1.25 }}>
      <Stack direction="row" gap={1} alignItems="center">
        <TickAll finding={finding} actions={actions} />
        {warn ? <ErrorOutline sx={{ color: "error.main", fontSize: 20 }} /> : <InfoOutlined sx={{ color: "text.secondary", fontSize: 20 }} />}
        <Typography sx={{ fontWeight: 700, fontSize: 15, flex: 1, minWidth: 0 }}>
          {/* The number stays with the last word. */}
          {`${finding.title}\u00A0·\u00A0${finding.items.length}`}
        </Typography>
        {finding.items.length > 1 && !MUST_FIX.has(finding.id) ? (
          <Button size="small" color="inherit" onClick={() => actions.save(finding.id, finding.items, { fine: true })} sx={{ flexShrink: 0, py: 0, color: "text.secondary" }}>
            Mark all fine
          </Button>
        ) : null}
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, mb: 0.75 }}>
        {finding.why}
      </Typography>
      <Items items={finding.items} base={base} check={finding.id} actions={actions} max={warn ? MAX_ITEMS : MAX_INFO} />
    </Box>
  );
}

/** What was marked fine, closed until asked for. */
function FineCard({ findings, base, actions }: { findings: Finding[]; base: string; actions: NoteActions }) {
  const [open, setOpen] = useState(false);
  const count = findings.reduce((sum, finding) => sum + finding.items.length, 0);
  return (
    <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, px: { xs: 1.5, md: 2 }, py: 1.25 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <CheckCircle sx={{ color: "success.main", fontSize: 20 }} />
        <Typography sx={{ fontWeight: 700, fontSize: 15, flex: 1 }}>Marked fine by you · {count}</Typography>
        <Button size="small" color="inherit" aria-expanded={open} onClick={() => setOpen((value) => !value)} sx={{ py: 0, color: "text.secondary" }}>
          {open ? "Hide" : "Show"}
        </Button>
      </Stack>
      {open
        ? findings.map((finding) => (
            <Box key={finding.id} sx={{ mt: 1 }}>
              <Stack direction="row" gap={1} alignItems="center">
                <TickAll finding={finding} actions={actions} />
                <Typography sx={{ fontSize: 13, fontWeight: 700, color: "text.secondary" }}>{finding.title}</Typography>
              </Stack>
              <Items items={finding.items} base={base} check={finding.id} actions={actions} />
            </Box>
          ))
        : null}
    </Box>
  );
}

function Step({ ok, title, children }: { ok: boolean | null; title: string; children?: ReactNode }) {
  return (
    <Stack direction="row" spacing={1.25} sx={{ py: 1, "& + &": { borderTop: 1, borderColor: "divider" } }}>
      {ok === null ? (
        <InfoOutlined sx={{ color: "text.disabled", fontSize: 20, mt: 0.1 }} />
      ) : ok ? (
        <CheckCircle sx={{ color: "success.main", fontSize: 20, mt: 0.1 }} />
      ) : (
        <ErrorOutline sx={{ color: "error.main", fontSize: 20, mt: 0.1 }} />
      )}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{title}</Typography>
        {children ? <Box sx={{ fontSize: 13.5, color: "text.secondary" }}>{children}</Box> : null}
      </Box>
    </Stack>
  );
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

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 1.25, md: 2.5 }, px: { xs: 1, sm: 2, md: 3 } }}>
      <PageHeader eyebrow={"FY " + fy.name} title="Check books" subtitle="Mistakes worth a second look, and a checklist before closing the year" />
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
        <Box sx={{ display: "grid", gap: { xs: 2.5, md: 3 }, gridTemplateColumns: { xs: "minmax(0,1fr)", lg: "minmax(0,1.6fr) minmax(0,1fr)" }, alignItems: "start" }}>
          <Stack spacing={1.5}>
            {noteError ? <Alert severity="error" onClose={() => setNoteError(null)}>{noteError}</Alert> : null}
            {result ? (
              <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>
                <Box component="span" sx={{ fontWeight: 700, color: "text.primary" }}>{result.made.toLocaleString("en-IN")} checks</Box> made: {CHECKS.length} rules on {result.books} books, {result.groups} groups and {result.months} months
              </Typography>
            ) : null}
            <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
              <Typography sx={{ fontWeight: 700, fontSize: { xs: 16, md: 18 } }}>
                {warnings.length ? `${warnings.length} ${warnings.length === 1 ? "thing" : "things"} to fix` : "Nothing to fix"}
              </Typography>
              {openIds.length > 1 ? (
                <Button size="small" color="inherit" sx={{ color: "text.secondary" }} onClick={() => pick(openIds, true)}>
                  Select all {openIds.length}
                </Button>
              ) : null}
            </Stack>
            {warnings.length === 0 ? (
              <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, px: 2, py: 1.5 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <CheckCircle sx={{ color: "success.main" }} />
                  <Typography>{fine.length ? "Everything left was marked fine by you." : "Dr and Cr agree, no suspense, no negative cash, no cash over the tax limits, no repeats."}</Typography>
                </Stack>
              </Box>
            ) : (
              warnings.map((finding) => <FindingCard key={finding.id} finding={finding} base={base} actions={actions} />)
            )}
            {infos.length ? (
              <>
                <Typography sx={{ fontWeight: 700, fontSize: 15, pt: 1 }}>Good to look at</Typography>
                {infos.map((finding) => (
                  <FindingCard key={finding.id} finding={finding} base={base} actions={actions} />
                ))}
              </>
            ) : null}
            {fine.length ? <FineCard findings={fine} base={base} actions={actions} /> : null}
            {chosen.length ? (
              <Stack
                direction="row"
                alignItems="center"
                spacing={1}
                role="region"
                aria-label="Selected lines"
                sx={{ position: "sticky", bottom: { xs: 76, md: 16 }, zIndex: 5, bgcolor: "background.paper", border: 1, borderColor: "#A69D8F", borderRadius: 3, boxShadow: 4, px: 1.5, py: 1 }}
              >
                <Typography sx={{ flex: 1, fontWeight: 700, fontSize: 14 }}>{chosen.length} selected</Typography>
                <Button size="small" variant="contained" onClick={() => markChosen(true)}>Fine</Button>
                <Button size="small" variant="outlined" onClick={() => markChosen(false)}>Not fine</Button>
                <Button size="small" color="inherit" onClick={() => setTicked(new Set())}>Clear</Button>
              </Stack>
            ) : null}
            {passed.length ? (
              <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, px: { xs: 1.5, md: 2 }, py: 1.25 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 15, mb: 0.75 }}>
                  Rules with nothing found · {passed.length} of {CHECKS.length}
                </Typography>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" }, columnGap: 2, rowGap: 0.4 }}>
                  {(allPassed ? passed : passed.slice(0, MAX_ITEMS)).map((check) => (
                    <Stack key={check.id} direction="row" spacing={0.75} alignItems="center">
                      <CheckCircle sx={{ color: "success.main", fontSize: 16 }} />
                      <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{check.label}</Typography>
                    </Stack>
                  ))}
                </Box>
                {passed.length > MAX_ITEMS ? (
                  <Button size="small" onClick={() => setAllPassed((value) => !value)} sx={{ mt: 0.5 }}>
                    {allPassed ? "Show fewer" : `Show all ${passed.length}`}
                  </Button>
                ) : null}
              </Box>
            ) : null}
          </Stack>

          <Stack spacing={1.5} sx={{ position: { lg: "sticky" }, top: { lg: 84 } }}>
          <RecoverEntries />
          <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, px: { xs: 1.5, md: 2 }, py: 1 }}>
            <Typography sx={{ fontWeight: 700, fontSize: 16, pt: 0.5 }}>Before closing the year</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
              Clear these or mark them fine, then lock the year from ⋮ on the companies page. The next year can start only after that.
            </Typography>
            <Step ok={!["one-sided", "balance", "lost", "no-record", "running-balance", "line-twice", "month-agrees"].some(has)} title="Dr and Cr agree in every book" />
            <Step ok={!["balance-sheet", "group-gone", "group-total"].some(has)} title="Balance Sheet agrees" />
            <Step ok={!has("outside-year")} title="Every date is in this year" />
            <Step ok={!has("opening-twice")} title="One opening balance in each book" />
            <Step ok={!has("suspense")} title="Suspense is zero" />
            <Step ok={!has("negative-cash")} title="Cash and bank never below zero" />
            <Step ok={!has("wrong-side")} title="Every balance on its usual side" />
            <Step ok={!has("duplicates") && !has("same-reference")} title="No entry posted twice" />
            <Step ok={!["cash-40a3", "cash-split", "cash-asset", "cash-loan", "cash-loan-parts", "cash-269st", "cash-receipt-parts"].some(has)} title="Cash within the tax limits">
              s.{law.expense} expense over ₹10,000, s.{law.taken} and {law.repaid} loans of ₹20,000, s.{law.received} receipt of ₹2 lakh
            </Step>
            <Step ok={!has("depreciation")} title="Depreciation posted" />
            <Step ok={null} title="Bank accounts matched with statements">
              Open each bank account and press Match bank with the last statement.
            </Step>
            <Step ok={oldDues.length === 0} title="Old dues followed up">
              {oldDues.length ? (
                <>
                  Unpaid for over 90 days:
                  <Items items={oldDues} base={base} />
                </>
              ) : (
                "Nobody owes you for over 90 days."
              )}
            </Step>
            <Step
              ok={Array.isArray(openings) ? openings.length === 0 : null}
              title="Openings match last year's closing"
            >
              {!previous ? (
                "This is the first year here."
              ) : Array.isArray(openings) ? (
                openings.length ? <Items items={openings} base={base} /> : `All accounts match FY ${previous.name}.`
              ) : (
                <Button size="small" variant="outlined" onClick={compareOpenings} disabled={openings === "loading"} sx={{ mt: 0.5 }}>
                  {openings === "loading" ? "Reading…" : openings === "error" ? "Could not read. Try again" : `Compare with FY ${previous.name}`}
                </Button>
              )}
            </Step>
          </Box>
          </Stack>
        </Box>
      )}
    </Container>
  );
}
