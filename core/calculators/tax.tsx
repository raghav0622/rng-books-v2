"use client";

import { Stack } from "@/components/ui";
import { useFYWatch } from "@/core/state";
import { Checkbox, FormControlLabel, MenuItem, TextField } from "@mui/material";
import { Boxes, commas, NumBox, Pick, Rates, read, Result, rupees, useKept, Work } from "./parts";
import { GST_RATES, gst, TDS_KINDS, type TdsKind, tds, tdsBook } from "./sums";

export function Gst() {
  const [{ amount: typed, rate: rateText, inside, away }, keep] = useKept("gst", { amount: "", rate: "18", inside: false, away: false });
  const [amount, rate] = [read(typed), read(rateText)];
  const bill = gst({ amount, rate, inside, away });
  const parts = away
    ? [[`IGST ${commas(rate)}%`, rupees(bill.igst)] as const]
    : ([[`CGST ${commas(rate / 2)}%`, rupees(bill.cgst)], [`SGST ${commas(rate / 2)}%`, rupees(bill.sgst)]] as const);
  // What was asked for stands last: the price with the tax, or without it.
  const [first, sought] = inside
    ? ([["With GST", rupees(bill.total)], ["Without GST", rupees(bill.taxable)]] as const)
    : ([["Without GST", rupees(bill.taxable)], ["With GST", rupees(bill.total)]] as const);
  const answer = amount
    ? {
        amount: inside ? bill.taxable : bill.total,
        value: sought[1],
        text: [first, ...parts, sought].map((line) => line.join(" ")).join("\n"),
        entry: { prefill: { amount: bill.total, particular: `${rupees(bill.taxable)} + GST ${commas(rate)}% ${rupees(bill.tax)}` } },
      }
    : null;
  return (
    <Work answer={answer}>
      <Stack gap={1}>
        <NumBox money first label="Amount" value={typed} onChange={(amount) => keep({ amount })} />
        <Rates label="GST" rates={GST_RATES} value={rateText} onChange={(rate) => keep({ rate })} />
        <Pick label="The amount" options={[["false", "Add GST"], ["true", "GST is in it"]] as const} value={String(inside)} onChange={(to) => keep({ inside: to === "true" })} />
        <Pick label="The other side is in" options={[["false", "Same state"], ["true", "Other state"]] as const} value={String(away)} onChange={(to) => keep({ away: to === "true" })} />
      </Stack>
      <Result lines={[[...first], ...parts.map(([label, value]) => [label, value] as [string, string])]} total={[...sought]} />
    </Work>
  );
}

const limitText = ({ one, month, year = 0, above, from }: TdsKind) =>
  above
    ? `Only on what is above ₹${commas(year)} in the year.`
    : from
      ? `None below ₹${commas(year)}.`
      : month
        ? `None up to ₹${commas(month)} a month.`
        : `None up to ${one ? `₹${commas(one)} in one payment and ` : ""}₹${commas(year)} in the year.`;

export function Tds() {
  const fy = useFYWatch();
  const [kept, keep] = useKept("tds", { way: "pay" as "pay" | "get", kind: "professional", amount: "", rate: "", gst: "", before: "", cut: false, noPan: false });
  const kind = TDS_KINDS.find((one) => one.id === kept.kind) ?? TDS_KINDS[0];
  const amount = read(kept.amount);
  const before = kind.month || kind.from ? 0 : read(kept.before);
  const own = kept.rate.trim() ? read(kept.rate) : undefined;
  const out = tds({ kind, amount, before, cut: kept.cut, noPan: kept.noPan, rate: own });
  const tax = gst({ amount, rate: read(kept.gst), inside: false, away: false }).tax;
  const pay = amount + tax - out.tax;

  const mine = kept.way === "get";
  const groups = new Map(fy.groups.map((group) => [group.id, group.name]));
  const book = tdsBook([...fy.accounts, ...fy.ledgers].filter((one) => !one.locked).map(({ id, name, group }) => ({ id, name, group: groups.get(group) ?? "" })), kept.way);
  const on = `TDS ${commas(out.rate)}% on ${rupees(out.on)}`;
  const answer = amount
    ? {
        amount: pay,
        value: `${rupees(out.tax)} TDS`,
        text: [kind.name, `Amount ${rupees(amount)}`, tax ? `GST ${rupees(tax)}` : null, out.due ? `${on} = ${rupees(out.tax)}` : "No TDS", `${mine ? "To get" : "To pay"} ${rupees(pay)}`].filter(Boolean).join("\n"),
        entry: {
          prefill: {
            amount: pay,
            type: mine ? ("CR" as const) : ("DR" as const),
            particular: out.due ? on : undefined,
            // The whole bill in its own ledger, and what is held back in the TDS book.
            ...(out.tax ? { parts: [{ book: "", amount: amount + tax }, { book: book ?? "", amount: -out.tax }] } : null),
          },
        },
      }
    : null;
  return (
    <Work answer={answer}>
      <Pick label="The bill is" options={[["pay", "I pay the bill"], ["get", "They pay me"]] as const} value={kept.way} onChange={(way) => keep({ way })} />
      <TextField select fullWidth size="small" label="Paid for" value={kind.id} onChange={(event) => keep({ kind: event.target.value, rate: "" })} sx={{ mt: 1.25 }}>
        {TDS_KINDS.map((one) => (
          <MenuItem key={one.id} value={one.id}>{one.name}</MenuItem>
        ))}
      </TextField>
      <Boxes sx={{ mt: 1.25 }}>
        <NumBox money first label="Amount without GST" value={kept.amount} onChange={(amount) => keep({ amount })} />
        <NumBox label="GST on the bill" unit="%" value={kept.gst} onChange={(gst) => keep({ gst })} />
        <NumBox label="TDS" unit="%" value={kept.rate || String(kind.rate)} onChange={(rate) => keep({ rate })} />
        {kind.month || kind.from ? null : <NumBox money label="Paid before this year" value={kept.before} onChange={(before) => keep({ before })} />}
      </Boxes>
      <Stack direction="row" flexWrap="wrap" sx={{ columnGap: 1, "& .MuiFormControlLabel-label": { fontSize: { xs: 14, md: 13 } } }}>
        <FormControlLabel control={<Checkbox size="small" checked={kept.noPan} onChange={(event) => keep({ noPan: event.target.checked })} />} label={mine ? "I gave no PAN" : "They gave no PAN"} />
        {before ? <FormControlLabel control={<Checkbox size="small" checked={kept.cut} onChange={(event) => keep({ cut: event.target.checked })} />} label="TDS was taken before" /> : null}
      </Stack>
      <Result
        lines={[
          [out.due ? on : "No TDS on this", rupees(out.tax)],
          ...(tax ? [["GST", rupees(tax)] as [string, string]] : []),
        ]}
        total={[mine ? "You get" : "To pay them", rupees(pay)]}
        note={`${limitText(kind)} ${kind.note ?? ""} Section ${kind.section}, ${kind.old} before.`.replace(/\s+/g, " ")}
      />
    </Work>
  );
}
