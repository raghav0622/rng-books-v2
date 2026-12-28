import { Document, Page, Text, View } from "@react-pdf/renderer";
import dayjs from "dayjs";
import type { ReactNode } from "react";
import { amount, bold, C, Foot, sheet } from "../report-pdf/paper";
import { inWords } from "../utils/amountInWords";
import { BookKind, drCr } from "../utils/drcr";
import { Letter, standing } from "./confirmation";

const long = (date: Date) => dayjs(date).format("D MMM YYYY");

export type LetterPdfProps = {
  letter: Letter;
  kind: BookKind;
  company: string;
  pan?: string | null;
  party: string;
  address?: string;
  partyPan?: string;
  from: Date;
  asOn: Date;
  /** With the entries, not only their totals. */
  entries: boolean;
};

/** A line to write on by hand. */
function Blank({ label, value }: { label: string; value?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 11 }}>
      <Text style={{ width: 62, color: C.muted }}>{label}</Text>
      <View style={{ flex: 1, borderBottomWidth: value ? 0 : 0.75, borderColor: C.faint, minHeight: 12 }}>
        {value ? <Text style={bold}>{value}</Text> : null}
      </View>
    </View>
  );
}

const WIDTHS = ["10%", "47%", "13%", "13%", "17%"] as const;
function Line({ cells, head, last }: { cells: ReactNode[]; head?: boolean; last?: boolean }) {
  return (
    // `fixed` may not be there at all on the other rows, or they break in two at the end of a page.
    <View wrap={false} {...(head ? { fixed: true } : null)} style={{ flexDirection: "row", borderBottomWidth: head || last ? 0.75 : 0.5, borderColor: head || last ? C.faint : C.soft, backgroundColor: head ? C.soft : undefined }}>
      {cells.map((cell, i) => (
        <Text key={i} style={{ width: WIDTHS[i], fontSize: 8.5, paddingVertical: 2.5, paddingHorizontal: 4, textAlign: i > 1 ? "right" : "left", ...(head || last ? bold : null) }}>
          {cell}
        </Text>
      ))}
    </View>
  );
}

/** A balance confirmation for the party to check, sign and send back, with its account below. */
export function LetterDocument({ letter, kind, company, pan, party, address, partyPan, from, asOn, entries }: LetterPdfProps) {
  const sided = (value: number) => (value ? `${amount(value)} ${drCr(value, kind)}` : amount(0));
  const box = { flex: 1, borderWidth: 0.75, borderColor: C.line, borderRadius: 3, padding: 10, minHeight: 128 } as const;
  return (
    <Document title={`Balance confirmation ${party}`} author={company}>
      <Page size="A4" style={sheet}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderColor: C.ink, paddingBottom: 8 }}>
          <View>
            <Text style={{ ...bold, fontSize: 15, lineHeight: 1.25 }}>{company}</Text>
            {pan ? <Text style={{ color: C.muted }}>PAN {pan}</Text> : null}
          </View>
          <Text style={{ color: C.muted }}>{long(new Date())}</Text>
        </View>

        <View style={{ marginTop: 14 }}>
          <Text style={{ color: C.muted }}>To</Text>
          <Text style={{ ...bold, fontSize: 11.5 }}>{party}</Text>
          {address ? <Text style={{ maxWidth: 260 }}>{address}</Text> : null}
        </View>

        <Text style={{ ...bold, fontSize: 11.5, marginTop: 14 }}>Confirmation of balance on {long(asOn)}</Text>
        <Text style={{ marginTop: 4 }}>In our books your account had this balance on {long(asOn)}:</Text>

        <View style={{ marginTop: 8, padding: 10, backgroundColor: C.soft, borderRadius: 3 }}>
          <Text style={{ ...bold, fontSize: 16, lineHeight: 1.25 }}>
            ₹ {sided(letter.closing)}
            <Text style={{ fontSize: 10.5 }}>   {standing(letter.closing, kind)}</Text>
          </Text>
          {letter.closing ? <Text style={{ marginTop: 2 }}>{inWords(letter.closing)}</Text> : null}
        </View>

        <Text style={{ marginTop: 10 }}>
          Please compare it with your books, fill in and sign the part on the right, and send a copy back to us. If your balance is
          different, please send us our account in your books.
        </Text>

        <View wrap={false} style={{ flexDirection: "row", gap: 12, marginTop: 12 }}>
          <View style={box}>
            <Text style={bold}>For {company}</Text>
            <View style={{ flex: 1 }} />
            <Text style={{ borderTopWidth: 0.75, borderColor: C.faint, paddingTop: 3, color: C.muted }}>Signature</Text>
          </View>
          <View style={box}>
            <Text style={bold}>Confirmed by {party}</Text>
            <Blank label="Our balance" />
            <Blank label="PAN" value={partyPan} />
            <Blank label="Date" />
            <View style={{ flex: 1, minHeight: 34 }} />
            <Text style={{ borderTopWidth: 0.75, borderColor: C.faint, paddingTop: 3, color: C.muted }}>Signature and stamp</Text>
          </View>
        </View>

        <Text style={{ ...bold, fontSize: 11.5, marginTop: 18, marginBottom: 5 }} minPresenceAhead={60}>
          Your account from {long(from)} to {long(asOn)}
        </Text>
        <Line head cells={["Date", "Particulars", "Dr ₹", "Cr ₹", "Balance ₹"]} />
        <Line cells={[dayjs(from).format("DD-MM-YY"), "Opening balance", "", "", sided(letter.opening)]} />
        {entries
          ? letter.lines.map((line, i) => (
              <Line key={i} cells={[dayjs(line.date).format("DD-MM-YY"), line.text, line.dr ? amount(line.dr) : "", line.cr ? amount(line.cr) : "", sided(line.balance)]} />
            ))
          : null}
        <Line last cells={[dayjs(asOn).format("DD-MM-YY"), "Closing balance", amount(letter.dr), amount(letter.cr), sided(letter.closing)]} />

        <Foot note="Made with RNG Books. Dr: you owe us. Cr: we owe you." />
      </Page>
    </Document>
  );
}
