"use client";

import { DateBox } from "@/components/DateBox";
import { Box, ButtonBase, Stack } from "@/components/ui";
import { interestFor, interestLedger, interestNote, otherWay, rateText, type Rate } from "@/core/interest/interest";
import { bookKind } from "@/core/insights/classify";
import { useFYWatch } from "@/core/state";
import { tokens } from "@/core/theme/theme";
import { fireDate, isWithinDays } from "@/schema-utils";
import { MenuItem, TextField } from "@mui/material";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { Boxes, commas, NumBox, Pick, read, Result, rupees, Table, useKept, Work } from "./parts";
import { between, byYear, emiOf, emiRows, fdOf, type LoanYear, plain, rdOf } from "./sums";

const day = (text: string) => (text ? dayjs(text).toDate() : dayjs().startOf("day").toDate());
const kept = (date: Date) => dayjs(date).format("YYYY-MM-DD");
const shown = (date: Date) => dayjs(date).format("D MMM YYYY");
const brief = (date: Date) => dayjs(date).format("DD-MM-YY");
const many = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;
/** "1 year 3 months", "6 months 5 days". */
export function spanText(from: Date, to: Date) {
  const { months, rest } = between(from, to);
  return [[Math.floor(months / 12), "year"], [months % 12, "month"], [rest, "day"]]
    .filter(([count]) => count)
    .map(([count, one]) => many(count as number, one as string))
    .join(" ");
}

const EVERY = [[0, "Simple interest"], [12, "Compound, every year"], [6, "Compound, every 6 months"], [3, "Compound, every 3 months"], [1, "Compound, every month"]] as const;

/** Between two days, simple or added to the loan as it goes. */
export function Interest() {
  const yearStart = fireDate(useFYWatch().fyStart);
  const [typed, keep] = useKept("interest", { amount: "", rate: "", per: "year" as Rate["per"], from: "", every: 0 as 0 | 1 | 3 | 6 | 12 });
  const [to, setTo] = useState(() => day(""));
  const from = typed.from ? day(typed.from) : yearStart < to ? yearStart : to;
  const [amount, rate] = [read(typed.amount), read(typed.rate)];
  const wrong = to < from;
  const out = interestFor({ amount, from, to, rate, per: typed.per, every: typed.every });
  const lastDay = dayjs(to).subtract(1, "day").toDate();
  const answer =
    amount && rate && out.days
      ? {
          amount: out.interest,
          value: rupees(out.interest),
          text: [
            `${rupees(amount)} at ${rateText({ rate, per: typed.per })}`,
            `${brief(from)} to ${brief(to)}, ${many(out.days, "day")}`,
            ...(out.lines.length > 1 ? out.lines.map((line) => `${brief(line.from)} to ${brief(line.to)}: ${rupees(line.interest)} on ${rupees(line.on)}`) : []),
            `Interest ${rupees(out.interest)}`,
            `With the amount ${rupees(out.total)}`,
          ].join("\n"),
          entry: { prefill: { amount: out.interest, particular: interestNote({ from, to: lastDay, rate, per: typed.per }) } },
        }
      : null;
  return (
    <Work answer={answer}>
      <Boxes>
        <NumBox money first label="Amount" value={typed.amount} onChange={(amount) => keep({ amount })} />
        <NumBox label="Rate" value={typed.rate} onChange={(rate) => keep({ rate })} help={rate ? otherWay({ rate, per: typed.per }) : undefined} />
      </Boxes>
      <Pick label="The rate is" sx={{ mt: 1 }} options={[["year", "% a year"], ["month", "₹ on 100 a month"]] as const} value={typed.per} onChange={(per) => keep({ per })} />
      <Boxes sx={{ mt: 1.5 }}>
        <DateBox label="Given on" value={from} onChange={(date) => keep({ from: kept(date) })} />
        <DateBox label="Comes back on" value={to} onChange={setTo} error={wrong ? "Before it was given" : null} />
        <TextField select size="small" label="Counted as" value={typed.every} onChange={(event) => keep({ every: Number(event.target.value) as typeof typed.every })} sx={{ gridColumn: "1 / -1" }}>
          {EVERY.map(([every, text]) => (
            <MenuItem key={every} value={every}>{text}</MenuItem>
          ))}
        </TextField>
      </Boxes>
      <Result
        lines={[
          [many(out.days, "day"), out.days >= 28 ? spanText(from, to) : ""],
          ["With the amount", rupees(out.total)],
        ]}
        total={["Interest", rupees(out.interest)]}
      />
      {out.lines.length > 1 ? (
        <Table label="How it grows" height={150} heads={["Up to", "On", "Interest"]} rows={out.lines.map((line) => [brief(line.to), plain(line.on), plain(line.interest)])} />
      ) : null}
    </Work>
  );
}

const BAR = 58;
/** One bar for each financial year: how much of it is interest, and how much pays the loan. */
function Years({ years }: { years: LoanYear[] }) {
  const most = Math.max(...years.map((year) => year.interest + year.principal));
  const part = (value: number) => `${Math.round((value / most) * BAR)}px`;
  const legend = (color: string, text: string) => (
    <Stack component="span" direction="row" alignItems="center" gap={0.5}>
      <Box component="span" sx={{ width: 9, height: 9, borderRadius: "2px", bgcolor: color }} />
      {text}
    </Stack>
  );
  return (
    <Box sx={{ mt: 1.25 }}>
      <Stack direction="row" alignItems="flex-end" gap="3px" role="img" aria-label={`Interest falls from ${rupees(years[0].interest)} in ${years[0].year} to ${rupees(years[years.length - 1].interest)} in ${years[years.length - 1].year}`} sx={{ height: BAR }}>
        {years.map((year) => (
          <Box key={year.year} title={`${year.year}\nInterest ${rupees(year.interest)}\nLoan paid ${rupees(year.principal)}\nLeft ${rupees(year.left)}`} sx={{ flex: "1 1 0", "&:hover": { filter: "brightness(1.12)" } }}>
            <Box sx={{ height: part(year.interest), bgcolor: tokens.brass, borderRadius: "3px 3px 0 0" }} />
            <Box sx={{ height: part(year.principal), bgcolor: tokens.umber }} />
          </Box>
        ))}
      </Stack>
      <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5, fontSize: 12, color: "text.secondary" }}>
        <span>{years[0].year}</span>
        {legend(tokens.brass, "Interest")}
        {legend(tokens.umber, "Loan paid")}
        <span>{years.length > 1 ? years[years.length - 1].year : ""}</span>
      </Stack>
    </Box>
  );
}

const TIME = [["years", "Years"], ["months", "Months"]] as const;
type Unit = (typeof TIME)[number][0];
const monthsOf = (time: string, unit: Unit) => Math.min(600, Math.round(read(time) * (unit === "years" ? 12 : 1)));

export function Emi() {
  const fy = useFYWatch();
  const [typed, keep] = useKept("emi", { amount: "", rate: "", time: "", unit: "years" as Unit, first: "" });
  const [all, setAll] = useState(false);
  const [amount, rate, months] = [read(typed.amount), read(typed.rate), monthsOf(typed.time, typed.unit)];
  const first = day(typed.first);
  const at = first.getTime();
  const rows = useMemo(() => (amount && months ? emiRows({ amount, rate, months, first: new Date(at) }) : []), [amount, rate, months, at]);
  const years = useMemo(() => byYear(rows), [rows]);
  const paid = rows.reduce((sum, row) => sum + row.emi, 0);

  // The one of this month, or the next that comes.
  const due = rows.find((row) => !dayjs(row.date).isBefore(dayjs().startOf("month"))) ?? rows[0];
  const ledger = interestLedger(fy.ledgers.map((book) => ({ id: book.id, name: book.name, kind: bookKind(book, fy.groups) })), { name: "Loan", get: false });
  const answer = rows.length
    ? {
        amount: rows[0].emi,
        value: `${rupees(emiOf({ amount, rate, months }))} a month`,
        text: [
          `Loan ${rupees(amount)} at ${commas(rate)}% for ${many(months, "month")}`,
          `EMI ${rupees(rows[0].emi)}`,
          `Interest in all ${rupees(paid - amount)}`,
          ...years.map((year) => `${year.year}: interest ${rupees(year.interest)}, loan paid ${rupees(year.principal)}, left ${rupees(year.left)}`),
        ].join("\n"),
        entry: {
          prefill: {
            amount: due.emi,
            type: "DR" as const,
            date: isWithinDays(due.date, fireDate(fy.fyStart), fireDate(fy.fyEnd)) ? due.date : undefined,
            particular: `EMI ${due.no} of ${rows.length}`,
            ...(due.interest ? { parts: [{ book: "", amount: due.principal }, { book: ledger?.id ?? "", amount: due.interest }] } : null),
          },
        },
      }
    : null;
  return (
    <Work answer={answer}>
      <Boxes>
        <NumBox money first label="Loan" value={typed.amount} onChange={(amount) => keep({ amount })} />
        <NumBox label="Rate" unit="% a year" value={typed.rate} onChange={(rate) => keep({ rate })} />
        <NumBox label="For" value={typed.time} onChange={(time) => keep({ time })} />
        <Pick label="Counted in" options={TIME} value={typed.unit} onChange={(unit) => keep({ unit })} sx={{ height: { md: 40 } }} />
        <DateBox label="First EMI on" value={first} onChange={(date) => keep({ first: kept(date) })} sx={{ gridColumn: "1 / -1" }} />
      </Boxes>
      <Result
        lines={[["Interest in all", rupees(rows.length ? paid - amount : 0)], ["Paid in all", rupees(paid)]]}
        total={["EMI a month", rupees(rows[0]?.emi ?? 0)]}
        note={due ? `EMI ${due.no} on ${shown(due.date)}: ${rupees(due.principal)} pays the loan, ${rupees(due.interest)} is interest.` : null}
      />
      {years.length ? <Years years={years} /> : null}
      {rows.length ? (
        <>
          <ButtonBase aria-expanded={all} onClick={() => setAll(!all)} sx={{ mt: 1, px: 0.75, ml: -0.75, minHeight: { xs: 36, md: 26 }, borderRadius: "6px", fontSize: 13, fontWeight: 600, color: tokens.bronze, "&:hover": { bgcolor: tokens.hover } }}>
            {all ? "Close the list" : `All ${rows.length} EMIs`}
          </ButtonBase>
          {all ? <Table label="All EMIs" height={230} heads={["Date", "Interest", "Loan", "Left"]} rows={rows.map((row) => [brief(row.date), plain(row.interest), plain(row.principal), plain(row.left)])} /> : null}
        </>
      ) : null}
    </Work>
  );
}

/** A deposit at a bank: put in once, or every month. */
export function Deposit() {
  const [typed, keep] = useKept("deposit", { way: "fd" as "fd" | "rd", amount: "", rate: "", time: "", unit: "years" as Unit });
  const [from, setFrom] = useState(() => day(""));
  const [amount, rate, months] = [read(typed.amount), read(typed.rate), monthsOf(typed.time, typed.unit)];
  const once = typed.way === "fd";
  const out = (once ? fdOf : rdOf)({ amount, rate, months });
  const end = dayjs(from).add(months, "month").toDate();
  const answer =
    amount && rate && months
      ? {
          amount: out.total,
          value: rupees(out.total),
          text: [
            `${once ? "FD" : "RD"} of ${rupees(amount)}${once ? "" : " a month"} at ${commas(rate)}% for ${many(months, "month")}`,
            `Put in ${rupees(out.paid)}`,
            `Interest ${rupees(out.interest)}`,
            `On ${shown(end)}: ${rupees(out.total)}`,
          ].join("\n"),
        }
      : null;
  return (
    <Work answer={answer}>
      <Pick label="Put in" options={[["fd", "FD, once"], ["rd", "RD, every month"]] as const} value={typed.way} onChange={(way) => keep({ way })} />
      <Boxes sx={{ mt: 1.5 }}>
        <NumBox money first label={once ? "Amount" : "Every month"} value={typed.amount} onChange={(amount) => keep({ amount })} />
        <NumBox label="Rate" unit="% a year" value={typed.rate} onChange={(rate) => keep({ rate })} />
        <NumBox label="For" value={typed.time} onChange={(time) => keep({ time })} />
        <Pick label="Counted in" options={TIME} value={typed.unit} onChange={(unit) => keep({ unit })} sx={{ height: { md: 40 } }} />
        <DateBox label="Starts on" value={from} onChange={setFrom} sx={{ gridColumn: "1 / -1" }} />
      </Boxes>
      <Result
        lines={[["Put in", rupees(out.paid)], ["Interest", rupees(out.interest)]]}
        total={[months ? `On ${shown(end)}` : "You get", rupees(out.total)]}
        note="Interest is added every three months. The bank's own figure can differ by a few rupees."
      />
    </Work>
  );
}
