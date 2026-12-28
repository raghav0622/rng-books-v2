"use client";

import { IconToolbar } from "@/components/IconToolbar";
import { usePhoneLayout, useTightLayout } from "@/components/LongList";
import { ToolbarMenu } from "@/components/ToolbarMenu";
import { Amount, Box, ButtonBase, Stack, Typography } from "@/components/ui";
import { fireDate } from "@/schema-utils";
import { Close } from "@mui/icons-material";
import { type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import type { FY } from "../fy";
import { inColour } from "../group/Block";
import { bookColour } from "../group/colours";
import { useGroupColours } from "../group/useColours";
import { HEADER_HEIGHT, room } from "../layout/constants";
import { HeaderTitleContext } from "../layout/headerTitle";
import { monthsOfYear } from "../recurring/schedule";
import { StatementPreviewProvider } from "../report/StatementPreview";
import { figure, tokens } from "../theme/theme";
import { GREEN, RED } from "../theme/tokens";
import { type BookKind, balanceColor, drCr, kindOfRecord } from "../utils/drcr";
import type { Book } from "../voucher/_book-api";
import type { BookEntry } from "../voucher/_schema";
import { BookDetailsBar, bookDetails } from "./BookDetails";
import { BookEntries } from "./BookEntries";
import { MonthStrip, WHOLE_YEAR } from "./MonthStrip";
import { bookMonths, periodWords } from "./bookMonths";
import { type FyPeriod, filterBookEntries, openingBeforePeriod, periodDebitCredit } from "./periodFilter";

const Money = ({ value, kind }: { value: number; kind: BookKind }) => <Amount value={value} dc={drCr(value, kind)} />;

/** How the balance came about: what there was, what the book gained and what it lost. */
function Sum({ kind, opening, totals }: { kind: BookKind; opening: number; totals: ReturnType<typeof periodDebitCredit> }) {
  const gained = { value: totals.credit, count: totals.credits, sign: "+", colour: GREEN };
  const lost = { value: totals.debit, count: totals.debits, sign: "−", colour: RED };
  const [dr, cr] = kind === "account" ? [gained, lost] : [lost, gained];
  const cell = (label: string, value: ReactNode, colour: string, sign = "", count = 0) => (
    <Box key={label} sx={{ minWidth: 0 }}>
      <Typography component="div" noWrap sx={{ fontSize: 12.5, fontWeight: 500, lineHeight: 1.3, color: "text.secondary" }}>
        {label}
        {count ? <Box component="span" sx={{ "@media (max-width: 349.95px)": { display: "none" } }}>, {count} {count === 1 ? "entry" : "entries"}</Box> : null}
      </Typography>
      <Typography component="div" noWrap sx={{ ...figure, fontSize: { xs: 16, lg: 18 }, lineHeight: 1.25, color: colour }}>
        {sign}
        {value}
      </Typography>
    </Box>
  );
  return (
    <Stack direction="row" columnGap={{ xs: 1.5, md: 3 }} justifyContent="space-between" sx={{ flex: { xs: "1 1 290px", md: "none" } }}>
      {cell("Opening", <Money value={opening} kind={kind} />, balanceColor(opening))}
      {cell("Debit", <Amount value={dr.value} />, dr.value ? dr.colour : tokens.faint, dr.value ? dr.sign : "", dr.count)}
      {cell("Credit", <Amount value={cr.value} />, cr.value ? cr.colour : tokens.faint, cr.value ? cr.sign : "", cr.count)}
    </Stack>
  );
}

/**
 * The page of one account or ledger. Its balance, how it came about and its
 * months are on the colour of its group, as the bar above them; its entries are
 * on white below.
 */
export function BookPage({ book, fy, children }: { book: Book; fy: FY; /** What can be done with the book. */ children: ReactNode }) {
  const setTitle = useContext(HeaderTitleContext);
  const phone = usePhoneLayout();
  const tight = useTightLayout();
  const kind = kindOfRecord(book.recordType);
  const group = fy.groups.find((one) => one.id === book.group);
  const colour = bookColour(book, useGroupColours());
  const entries = book.transactions as BookEntry[];

  const [period, setPeriod] = useState<FyPeriod>(WHOLE_YEAR);
  const { fyStart, fyEnd } = fy;
  const months = useMemo(() => bookMonths(entries, monthsOfYear(fireDate(fyStart), fireDate(fyEnd)).map(({ key, label }) => ({ key, label: label.slice(0, 3) }))), [entries, fyStart, fyEnd]);
  const rows = useMemo(() => filterBookEntries(entries, period, fyStart, fyEnd), [entries, period, fyStart, fyEnd]);
  const opening = useMemo(() => openingBeforePeriod(entries, period, fyStart, fyEnd), [entries, period, fyStart, fyEnd]);
  const totals = useMemo(() => periodDebitCredit(rows), [rows]);
  const closing = rows.length ? rows[rows.length - 1].nextBalance : opening;
  const whole = period.kind === "fy";
  const balance = whole ? book.balance : closing;

  // Once the balance has gone under the bar, the bar says it.
  const [figureNode, setFigureNode] = useState<HTMLElement | null>(null);
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    if (!figureNode) return;
    const watch = new IntersectionObserver(([seen]) => setPassed(!seen.isIntersecting), { rootMargin: `-${phone ? HEADER_HEIGHT.phone : HEADER_HEIGHT.wide}px 0px 0px` });
    watch.observe(figureNode);
    return () => watch.disconnect();
  }, [figureNode, phone]);

  const place = (group && group.name) || (kind === "account" ? "Account" : "Ledger");
  useEffect(() => {
    setTitle?.({
      title: book.name,
      subtitle: passed ? <Box component="b" sx={{ ...figure, color: balanceColor(balance) }}><Money value={balance} kind={kind} /></Box> : book.locked ? `${place}, locked` : fy.locked ? `${place}, year locked` : place,
      colour,
      back: `/company/${fy.id}/${kind === "account" ? "accounts" : "ledgers"}`,
      menu: <ToolbarMenu label="More for this book">{children}</ToolbarMenu>,
    });
  });
  useEffect(() => () => setTitle?.(null), [setTitle]);

  const tools = phone ? null : tight ? <ToolbarMenu label="More for this book">{children}</ToolbarMenu> : <IconToolbar>{children}</IconToolbar>;

  return (
    <StatementPreviewProvider>
      <Box style={inColour(colour)} sx={{ bgcolor: "var(--c)", color: "var(--on)" }}>
        <Box
          component="section"
          aria-label="Balance"
          sx={{ ...room, pt: { xs: 0.25, md: 0.5 }, pb: { xs: 1, md: 1.5 }, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "fit-content(max(35%, 372px)) minmax(0, 1fr)" }, columnGap: 3.5, rowGap: 1, alignItems: "center" }}
        >
          <Stack gap={1} sx={{ minWidth: 0 }}>
            <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={{ xs: 1.5, md: 3 }} rowGap={0.75} sx={{ px: 0.5 }}>
              <Stack direction="row" alignItems="center" gap={1} sx={{ flexGrow: { xs: 1, sm: 0 }, justifyContent: "space-between" }}>
                <Typography
                  ref={setFigureNode}
                  component="p"
                  noWrap
                  sx={{ fontWeight: 750, fontStretch: "78%", fontSize: { xs: 38, md: 40, lg: 46 }, lineHeight: 1.05, letterSpacing: "-0.015em", color: balance ? balanceColor(balance) : "text.secondary", "& .drcr": { fontSize: "0.5em" }, "& .paise": { fontSize: "0.62em" } }}
                >
                  <Amount value={balance} dc={drCr(balance, kind)} rupee />
                </Typography>
                {whole ? null : (
                  <ButtonBase
                    onClick={() => setPeriod(WHOLE_YEAR)}
                    aria-label={`${periodWords(period)}. Show the whole year`}
                    sx={{ flexShrink: 0, height: 34, pl: 1.25, pr: 0.75, gap: 0.5, borderRadius: "99px", fontSize: 14, fontWeight: 650, whiteSpace: "nowrap", bgcolor: "#fff", "&:hover": { bgcolor: "rgba(255,255,255,.7)" } }}
                  >
                    {periodWords(period)}
                    <Close sx={{ fontSize: 17, color: "text.secondary" }} />
                  </ButtonBase>
                )}
              </Stack>
              <Sum kind={kind} opening={opening} totals={totals} />
            </Stack>
            <BookDetailsBar details={bookDetails(book, group?.name)} />
          </Stack>
          <MonthStrip months={months} kind={kind} period={period} onPeriod={setPeriod} />
        </Box>
        <Box sx={{ minHeight: "60vh", borderRadius: "22px 22px 0 0", bgcolor: "background.paper", color: "text.primary" }}>
          <Box sx={{ ...room, pt: 1 }}>
            <BookEntries fy={fy} book={book} kind={kind} rows={rows} opening={opening} closing={closing} colour={colour} tools={tools} listKey={`${period.kind}:${period.id}`} />
          </Box>
        </Box>
      </Box>
    </StatementPreviewProvider>
  );
}
