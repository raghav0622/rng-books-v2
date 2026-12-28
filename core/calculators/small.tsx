"use client";

import { DateBox } from "@/components/DateBox";
import { Box, ButtonBase, IconButton, Stack, Tip, Typography } from "@/components/ui";
import { bookKind } from "@/core/insights/classify";
import { useFYWatch } from "@/core/state";
import { tokens, typeBox } from "@/core/theme/theme";
import { inHindi, inWords } from "@/core/utils/amountInWords";
import { currency, fireDate } from "@/schema-utils";
import { ContentCopyRounded } from "@mui/icons-material";
import { InputBase, MenuItem, TextField } from "@mui/material";
import dayjs from "dayjs";
import { useState } from "react";
import { spanText } from "./loans";
import { Boxes, commas, type Line, NumBox, Pick, read, Result, rupees, Table, useKept, usePlace, Work } from "./parts";
import { ASSETS, between, countCash, type Counts, depreciation, NOTES, percents, plain, thirdOf } from "./sums";

type PercentKey = keyof ReturnType<typeof percents>;

/** Two numbers, and every answer they can mean: no choosing first what is to be worked out. */
export function Percent() {
  const [{ a: aText, b: bText, pick }, keep] = useKept("percent", { a: "", b: "", pick: "of" as PercentKey });
  const [a, b] = [read(aText), read(bText)];
  const out = percents(a, b);
  const [x, y] = [commas(a), commas(b)];
  const rows: [PercentKey, string, string][] = [
    ["of", `${x}% of ${y}`, commas(out.of)],
    ["more", `${y} + ${x}%`, commas(out.more)],
    ["less", `${y} − ${x}%`, commas(out.less)],
    ["share", `${x} out of ${y}`, out.share === null ? "–" : `${commas(out.share)}%`],
    ["change", `From ${x} to ${y}`, out.change === null ? "–" : `${out.change > 0 ? "+" : ""}${commas(out.change)}%`],
  ];
  const [, asked, value] = rows.find(([key]) => key === pick) ?? rows[0];
  const money = pick === "share" || pick === "change" ? 0 : out[pick] ?? 0;
  const answer = a && b ? { amount: money, value: `${asked} = ${value}`, text: `${asked} = ${value}`, entry: money > 0 ? { prefill: { amount: money, particular: `${asked}` } } : null } : null;
  return (
    <Work answer={answer}>
      <Boxes>
        <NumBox first label="Percent, or a number" value={aText} onChange={(a) => keep({ a })} />
        <NumBox label="Of this number" value={bText} onChange={(b) => keep({ b })} />
      </Boxes>
      <Box role="radiogroup" aria-label="Answer" sx={{ mt: 1.25, mx: -0.75 }}>
        {rows.map(([key, text, value]) => {
          const on = key === pick;
          return (
            <ButtonBase key={key} role="radio" aria-checked={on} onClick={() => keep({ pick: key })} sx={{ width: "100%", minHeight: { xs: 40, md: 28 }, px: 0.75, gap: 1, justifyContent: "space-between", borderRadius: "7px", fontSize: { xs: 15, md: 13 }, fontVariantNumeric: "tabular-nums", bgcolor: on ? tokens.wash : "transparent", "&:hover": { bgcolor: on ? tokens.wash : tokens.hover } }}>
              <Typography component="span" noWrap sx={{ fontSize: "inherit", color: "text.secondary" }}>{text}</Typography>
              <Box component="span" sx={{ fontWeight: on ? 700 : 600, whiteSpace: "nowrap" }}>{value}</Box>
            </ButtonBase>
          );
        })}
      </Box>
    </Work>
  );
}

type Side = "cost" | "percent" | "price";

/** Cost, profit and price: any two give the third. */
export function Price() {
  const [typed, keep] = useKept("price", { cost: "", percent: "", price: "", gst: "", on: "cost" as "cost" | "price", given: ["cost", "percent"] as Side[] });
  const known = (side: Side) => (typed.given.includes(side) && typed[side].trim() ? read(typed[side]) : undefined);
  const out = thirdOf({ cost: known("cost"), percent: known("percent"), price: known("price"), on: typed.on });
  const box = (side: Side, label: string, unit?: string) => {
    const given = typed.given.includes(side);
    return (
      <NumBox
        first={side === "cost"}
        money={side !== "percent"}
        label={label}
        unit={unit}
        value={given ? typed[side] : out ? commas(out[side]) : ""}
        // The two typed last are the ones that are known.
        onChange={(text) => keep({ [side]: text, given: given ? typed.given : [typed.given[1], side], ...(given ? null : { [typed.given[1]]: typed[typed.given[1]] }) })}
        sx={given ? undefined : { "& .MuiOutlinedInput-root": { bgcolor: tokens.wash, fontWeight: 700 } }}
      />
    );
  };
  const price = out?.price ?? 0;
  const profit = price - (out?.cost ?? 0);
  const rate = read(typed.gst);
  const withGst = Math.round(price * (100 + rate)) / 100;
  const share = (of: number) => (of ? `${commas((profit / of) * 100)}%` : "–");
  const lines: Line[] = [
    [profit < 0 ? "Loss" : "Profit", rupees(Math.abs(profit))],
    ["On the cost", share(out?.cost ?? 0)],
    ["On the price", share(price)],
  ];
  const total: Line = rate ? [`Price with GST ${commas(rate)}%`, rupees(withGst)] : ["Price", rupees(price)];
  const answer = out ? { amount: rate ? withGst : price, value: total[1] as string, text: [["Cost", rupees(out.cost)], ...lines, total].map((line) => line.join(" ")).join("\n") } : null;
  return (
    <Work answer={answer}>
      <Boxes>
        {box("cost", "Cost")}
        {box("percent", "Profit", "%")}
        {box("price", "Price")}
        <NumBox label="GST on it" unit="%" value={typed.gst} onChange={(gst) => keep({ gst })} />
      </Boxes>
      <Pick label="Profit is counted" sx={{ mt: 1 }} options={[["cost", "Profit on the cost"], ["price", "On the price"]] as const} value={typed.on} onChange={(on) => keep({ on })} />
      <Result lines={lines} total={total} />
    </Work>
  );
}

const CREDIT = [15, 30, 45, 60, 90];

/** Days between two dates, or the day a payment falls due. */
export function Days() {
  const [from, setFrom] = useState(() => dayjs().startOf("day").toDate());
  const [text, setText] = useState("45");
  const count = /^\s*-?\d{1,5}\s*$/.test(text) ? Number(text) : 0;
  const to = dayjs(from).add(count, "day").toDate();
  const away = between(new Date(), to).days;
  const shown = (date: Date) => dayjs(date).format("D MMM YYYY");
  const days = (value: number) => `${Math.abs(value)} day${Math.abs(value) === 1 ? "" : "s"}`;
  const line = `${shown(from)} ${count < 0 ? "−" : "+"} ${days(count)} = ${dayjs(to).format("ddd, D MMM YYYY")}`;
  return (
    <Work answer={{ amount: 0, value: `${days(count)}, ${shown(to)}`, text: line }}>
      <Boxes columns="1fr 1fr">
        <DateBox label="From, or bill date" value={from} onChange={setFrom} />
        <DateBox label="To, or due date" value={to} onChange={(date) => setText(String(between(from, date).days))} />
      </Boxes>
      <Stack direction="row" gap={0.5} sx={{ mt: 1.25 }}>
        {CREDIT.map((one) => (
          <ButtonBase key={one} aria-pressed={count === one} onClick={() => setText(String(one))} sx={{ flex: "1 1 0", height: { xs: 42, md: 34 }, borderRadius: "8px", border: `1px solid ${count === one ? tokens.umber : tokens.edge}`, fontSize: { xs: 15, md: 13 }, fontWeight: 600, bgcolor: count === one ? tokens.wash : "#fff" }}>
            {one}
          </ButtonBase>
        ))}
        <Stack direction="row" alignItems="center" sx={{ ...typeBox, flex: "2 1 0", height: { xs: 42, md: 34 }, px: 1 }}>
          <InputBase value={text} onChange={(event) => setText(event.target.value.replace(/[^\d-]/g, ""))} onFocus={(event) => event.target.select()} inputProps={{ inputMode: "numeric", autoComplete: "off", "aria-label": "Days" }} sx={{ flex: 1, fontSize: { xs: 15, md: 13 }, fontWeight: 600, "& input": { p: 0 } }} />
          <Box component="span" sx={{ fontSize: 13, color: "text.secondary" }}>days</Box>
        </Stack>
      </Stack>
      <Result
        lines={[
          ["That is", spanText(from, to) || "the same day"],
          ["From today", away === 0 ? "today" : away > 0 ? `in ${days(away)}` : `${days(away)} ago`],
        ]}
        total={[dayjs(to).format("dddd"), shown(to)]}
      />
    </Work>
  );
}

/** The notes as they look in the hand: new series, and the coins. */
const LOOKS: Record<number, [ground: string, ink: string]> = {
  500: ["#A9A99B", "#26261F"],
  200: ["#F3BC4B", "#43300A"],
  100: ["#B3A7CE", "#2C2348"],
  50: ["#74C1CF", "#0F3A43"],
  20: ["#CBCF6B", "#3A3C0C"],
  10: ["#B58A68", "#33200F"],
  5: ["#D8BC74", "#43330D"],
  2: ["#CDD0D2", "#2E3133"],
  1: ["#CDD0D2", "#2E3133"],
};

/** The cash in the drawer, against the Cash book. */
export function CashCount() {
  const fy = useFYWatch();
  const books = fy.accounts.filter((book) => bookKind(book, fy.groups) === "cash");
  const [{ counts, bookId }, keep] = useKept<{ counts: Counts; bookId: string }>("cash", { counts: {}, bookId: "" });
  const book = books.find((one) => one.id === bookId) ?? books[0];
  const total = countCash(counts);
  const short = book ? Math.round((book.balance - total) * 100) / 100 : 0;
  const answer = total
    ? {
        amount: book ? Math.abs(short) : total,
        value: rupees(total),
        text: [...NOTES.filter((note) => counts[note]).map((note) => `${note} × ${counts[note]} = ${plain(note * counts[note]!)}`), `Cash counted ${rupees(total)}`, inWords(total)].join("\n"),
        entry:
          book && short && !book.locked
            ? { bookId: book.id, prefill: { amount: Math.abs(short), type: short > 0 ? ("DR" as const) : ("CR" as const), date: new Date(), particular: `Cash ${short > 0 ? "short" : "over"} on counting` } }
            : null,
      }
    : null;
  return (
    <Work answer={answer}>
      {books.length > 1 ? (
        <TextField select fullWidth size="small" label="Cash book" value={book.id} onChange={(event) => keep({ bookId: event.target.value })} sx={{ mb: 1.25 }}>
          {books.map((one) => (
            <MenuItem key={one.id} value={one.id}>{one.name}</MenuItem>
          ))}
        </TextField>
      ) : null}
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 0.75 }}>
        {NOTES.map((note) => {
          const coin = note < 10;
          const [ground, ink] = LOOKS[note];
          return (
            <Stack component="label" key={note} direction="row" alignItems="center" gap={0.75} sx={{ ...typeBox, height: { xs: 44, md: 36 }, pl: 0.5, pr: 1, cursor: "text" }}>
              <Box component="span" sx={{ width: coin ? 28 : 42, height: coin ? 28 : 24, mx: coin ? "7px" : 0, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: coin ? "50%" : "3px", bgcolor: ground, color: ink, fontSize: 13, fontWeight: 700, boxShadow: `inset 0 0 0 1px rgba(0,0,0,.14), inset 0 0 0 3px rgba(255,255,255,${coin ? 0.35 : 0.2})` }}>
                {note}
              </Box>
              <InputBase
                value={counts[note] ?? ""}
                placeholder="0"
                onFocus={(event) => event.target.select()}
                onChange={(event) => keep({ counts: { ...counts, [note]: Number(event.target.value.replace(/\D/g, "").slice(0, 5)) || undefined } })}
                inputProps={{ inputMode: "numeric", autoComplete: "off", "aria-label": coin ? `${note} rupee coins` : `${note} rupee notes` }}
                sx={{ flex: 1, minWidth: 0, fontSize: { xs: 16, md: 14 }, fontWeight: 600, "& input": { p: 0, textAlign: "right" } }}
              />
            </Stack>
          );
        })}
      </Box>
      <Result
        lines={[
          ["Counted", rupees(total)],
          ...(book ? [[`In ${book.name}`, currency(book.balance).trim()] as Line] : []),
        ]}
        total={book && total ? [short ? (short > 0 ? "Short" : "Too much") : "It matches", rupees(Math.abs(short))] : null}
        note={total ? <ButtonBase onClick={() => keep({ counts: {} })} sx={{ px: 0.75, ml: -0.75, borderRadius: "6px", font: "inherit", fontWeight: 600, color: tokens.bronze, "&:hover": { bgcolor: tokens.hover } }}>Count again</ButtonBase> : null}
      />
    </Work>
  );
}

/** As it goes on a cheque, in English and in Hindi. */
export function Words() {
  const { copy } = usePlace();
  const [{ amount: typed }, keep] = useKept("words", { amount: "" });
  const amount = read(typed);
  const [english, hindi] = [amount ? inWords(amount) : "", amount ? inHindi(amount) : ""];
  const line = { minHeight: 38, py: 0.25, borderBottom: `1px solid ${tokens.lineStrong}` } as const;
  const words = (text: string, name: string, lang?: string) => (
    <Stack direction="row" alignItems="flex-end" gap={0.5} sx={line}>
      <Typography lang={lang} sx={{ flex: 1, fontSize: { xs: 15, md: 13.5 }, lineHeight: 1.35, fontWeight: 600 }}>{text}</Typography>
      {text ? (
        <Tip title={`Copy in ${name}`}>
          <IconButton size="small" aria-label={`Copy in ${name}`} onClick={() => copy(text, "Words")} sx={{ "& svg": { fontSize: 15 } }}>
            <ContentCopyRounded />
          </IconButton>
        </Tip>
      ) : null}
    </Stack>
  );
  return (
    <Work answer={amount ? { amount, value: rupees(amount), text: english } : null}>
      <NumBox money first label="Amount" value={typed} onChange={(amount) => keep({ amount })} sx={{ width: "100%" }} />
      <Box sx={{ mt: 1.25, px: 1.25, pt: 0.5, pb: 1.25, borderRadius: "8px", border: `1px solid ${tokens.line}`, bgcolor: tokens.soft, backgroundImage: `repeating-linear-gradient(115deg, transparent 0 9px, rgba(176,129,46,.055) 9px 10px)` }}>
        {words(english, "English")}
        {words(hindi, "Hindi", "hi")}
        <Stack direction="row" justifyContent="flex-end" sx={{ mt: 1 }}>
          <Box sx={{ minWidth: 130, px: 1, py: 0.25, textAlign: "right", border: `1.5px solid ${tokens.lineStrong}`, bgcolor: "#fff", fontSize: 15, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{amount ? `${rupees(amount).replace(/\.00$/, "")}/-` : "₹"}</Box>
        </Stack>
      </Box>
    </Work>
  );
}

const YEARS = [[1, "1 year"], [5, "5"], [10, "10"], [15, "15"]] as const;

export function Depreciation() {
  const fy = useFYWatch();
  const [fyStart, fyEnd] = [fireDate(fy.fyStart), fireDate(fy.fyEnd)];
  const [typed, keep] = useKept("depreciation", { asset: ASSETS[0].name, cost: "", rate: "", straight: false, years: 5 });
  const [from, setFrom] = useState(fyStart);
  const asset = ASSETS.find((one) => one.name === typed.asset) ?? ASSETS[0];
  const cost = read(typed.cost);
  const rate = typed.rate.trim() ? read(typed.rate) : asset.rate;
  const rows = depreciation({ cost, rate, from, years: typed.years, straight: typed.straight });
  const now = rows.find((row) => dayjs(row.end).isSame(fyEnd, "day")) ?? rows[0];
  const ledger = fy.ledgers.find((book) => /depreciation|घिसावट|मूल्यह्रास/i.test(book.name) && !book.locked);
  const note = now ? `Depreciation ${commas(rate)}% on ${rupees(typed.straight ? cost : now.open)}${now.half ? `, half for ${now.days} days` : ""}` : "";
  const answer = now
    ? {
        amount: now.amount,
        value: rupees(now.amount),
        text: [note, ...rows.map((row) => `${row.year}: ${rupees(row.amount)}, left ${rupees(row.close)}`)].join("\n"),
        entry: { prefill: { amount: now.amount, type: "DR" as const, date: dayjs(now.end).isSame(fyEnd, "day") ? now.end : undefined, secondaryBook: ledger?.id ?? null, particular: note } },
      }
    : null;
  return (
    <Work answer={answer}>
      <TextField select fullWidth size="small" label="Of" value={asset.name} onChange={(event) => keep({ asset: event.target.value, rate: "" })}>
        {ASSETS.map((one) => (
          <MenuItem key={one.name} value={one.name}>{one.name}, {one.rate}%</MenuItem>
        ))}
      </TextField>
      <Boxes sx={{ mt: 1.25 }}>
        <NumBox money first label="Cost, or left of it" value={typed.cost} onChange={(cost) => keep({ cost })} />
        <NumBox label="Rate" unit="%" value={typed.rate || String(asset.rate)} onChange={(rate) => keep({ rate })} />
        <DateBox label="In use from" value={from} onChange={setFrom} />
        <Pick label="Years" options={YEARS} value={typed.years} onChange={(years) => keep({ years })} sx={{ height: { md: 40 } }} />
      </Boxes>
      <Pick label="Counted on" sx={{ mt: 1.25 }} options={[["wdv", "On what is left"], ["slm", "On the cost"]] as const} value={typed.straight ? "slm" : "wdv"} onChange={(way) => keep({ straight: way === "slm" })} />
      <Result total={[now ? now.year : "This year", rupees(now?.amount ?? 0)]} note={now?.half ? `Used for ${now.days} days in ${now.year}, less than 180: half the rate.` : null} />
      {rows.length > 1 ? <Table label="Year by year" height={rows.length > 6 ? 180 : undefined} heads={["Year", "Depreciation", "Left"]} rows={rows.map((row) => [row.year, plain(row.amount), plain(row.close)])} /> : null}
    </Work>
  );
}
