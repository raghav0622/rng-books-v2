"use client";

import { ListSkeleton } from "@/components/Skeletons";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { useCompanyWatch, useFYWatch } from "@/core";
import { previousYearOf, useLoadYearAccountBalances } from "@/core/insights/_api";
import { CheckItem, Finding, checkBooks, openingMismatches } from "@/core/insights/checks";
import { bookKind } from "@/core/insights/classify";
import { ageBalance } from "@/core/insights/parties";
import { useYearContext } from "@/core/year";
import { currency, fireDate } from "@/schema-utils";
import { CheckCircle, ErrorOutline, InfoOutlined } from "@mui/icons-material";
import { Box, Button, Container, Link as MuiLink, Stack, Typography } from "@mui/material";
import Link from "@/core/navigation/Link";
import { ReactNode, useEffect, useMemo, useState } from "react";

const MAX_ITEMS = 12;

function Items({ items, base }: { items: CheckItem[]; base: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, MAX_ITEMS);
  return (
    <Box>
      {shown.map((item, index) => (
        <Stack key={index} direction="row" spacing={1} alignItems="baseline" sx={{ py: 0.4, fontSize: 13.5, "& + &": { borderTop: "1px solid #F4F4F5" } }}>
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
        </Stack>
      ))}
      {items.length > MAX_ITEMS ? (
        <Button size="small" onClick={() => setAll((value) => !value)} sx={{ mt: 0.5 }}>
          {all ? "Show fewer" : `Show all ${items.length}`}
        </Button>
      ) : null}
    </Box>
  );
}

function FindingCard({ finding, base }: { finding: Finding; base: string }) {
  const warn = finding.level === "warn";
  return (
    <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: warn ? "#F5C2C0" : "divider", borderRadius: 3, px: { xs: 1.5, md: 2 }, py: 1.25 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        {warn ? <ErrorOutline sx={{ color: "error.main", fontSize: 20 }} /> : <InfoOutlined sx={{ color: "text.secondary", fontSize: 20 }} />}
        <Typography sx={{ fontWeight: 800, fontSize: 15 }}>
          {finding.title} · {finding.items.length}
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, mb: 0.75 }}>
        {finding.why}
      </Typography>
      <Items items={finding.items} base={base} />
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
  const { ensureAllEntries } = useYearContext();
  const loadBalances = useLoadYearAccountBalances();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [openings, setOpenings] = useState<"idle" | "loading" | "error" | CheckItem[]>("idle");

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

  const findings = useMemo(
    () => (state === "ready" ? checkBooks(fy.accounts as never, fy.ledgers as never, fy.groups) : []),
    [state, fy.accounts, fy.ledgers, fy.groups]
  );
  const has = (id: string) => findings.find((finding) => finding.id === id);
  const oldDues = useMemo(() => {
    const end = fireDate(fy.fyEnd);
    const asOf = new Date() < end ? new Date() : end;
    return fy.accounts.filter(
      (book) =>
        bookKind(book, fy.groups) === "debtors" &&
        ageBalance(book.transactions as never, asOf).buckets[3] > 0
    ).length;
  }, [fy.accounts, fy.groups, fy.fyEnd]);
  const previous = previousYearOf(company.fy ?? [], fy.fyStart);
  const base = `/company/${fy.id}`;

  const compareOpenings = async () => {
    if (!previous) return;
    setOpenings("loading");
    try {
      setOpenings(openingMismatches(fy.accounts as never, await loadBalances(previous.id)));
    } catch {
      setOpenings("error");
    }
  };

  const warnings = findings.filter((finding) => finding.level === "warn");
  const notes = findings.filter((finding) => finding.level === "info");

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
            <Typography sx={{ fontWeight: 800, fontSize: { xs: 16, md: 18 } }}>
              {warnings.length ? `${warnings.length} things to fix` : "Nothing to fix"}
            </Typography>
            {warnings.length === 0 ? (
              <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, px: 2, py: 1.5 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <CheckCircle sx={{ color: "success.main" }} />
                  <Typography>No suspense, no negative cash, no swapped sides, no cash over the tax limits, no repeats.</Typography>
                </Stack>
              </Box>
            ) : (
              warnings.map((finding) => <FindingCard key={finding.id} finding={finding} base={base} />)
            )}
            {notes.length ? (
              <>
                <Typography sx={{ fontWeight: 800, fontSize: 15, pt: 1 }}>Good to look at</Typography>
                {notes.map((finding) => (
                  <FindingCard key={finding.id} finding={finding} base={base} />
                ))}
              </>
            ) : null}
          </Stack>

          <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, px: { xs: 1.5, md: 2 }, py: 1, position: { lg: "sticky" }, top: { lg: 84 } }}>
            <Typography sx={{ fontWeight: 800, fontSize: 16, pt: 0.5 }}>Before closing the year</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
              New year locks this one. Clear these first.
            </Typography>
            <Step ok={!has("suspense")} title="Suspense is zero" />
            <Step ok={!has("negative-cash")} title="Cash and bank never below zero" />
            <Step ok={!has("wrong-side")} title="Every balance on its usual side" />
            <Step ok={!has("duplicates")} title="No entry posted twice" />
            <Step ok={!has("cash-40a3") && !has("cash-269st")} title="Cash within the tax limits">
              s.40A(3) expense over ₹10,000 and s.269ST receipt of ₹2 lakh
            </Step>
            <Step ok={null} title="Bank accounts matched with statements">
              Open each bank account and press Match bank with the last statement.
            </Step>
            <Step ok={oldDues === 0} title="Old dues followed up">
              {oldDues ? (
                <>
                  {oldDues} parties owe money for over 90 days.{" "}
                  <MuiLink component={Link} href={`${base}/parties`}>
                    See parties
                  </MuiLink>
                </>
              ) : (
                "No party owes for over 90 days."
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
        </Box>
      )}
    </Container>
  );
}
