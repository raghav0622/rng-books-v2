import { Document, Page, Text, View } from "@react-pdf/renderer";
import dayjs from "dayjs";
import { amount, bold, C, Foot, sheet } from "../report-pdf/paper";
import { Brs, brsParts } from "./brs";

const sided = (value: number) => `${amount(value)} ${value < 0 ? "Cr" : "Dr"}`;
const signed = (value: number) => `${value < 0 ? "−" : "+"} ${amount(value)}`;
const colorOf = (value: number) => (value < 0 ? C.red : C.green);

/** A balance, at the start and at the end. */
function Balance({ label, value }: { label: string; value: number }) {
  return (
    <View wrap={false} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 3, paddingVertical: 4.5, paddingHorizontal: 6, backgroundColor: C.soft, borderRadius: 3 }}>
      <Text style={bold}>{label}</Text>
      <Text style={{ ...bold, color: colorOf(value) }}>{sided(value)}</Text>
    </View>
  );
}

function Item({ date, text, value }: { date: Date; text: string; value: string }) {
  return (
    <View wrap={false} style={{ flexDirection: "row", paddingVertical: 1.9, paddingHorizontal: 6, borderTopWidth: 0.5, borderColor: C.soft, fontSize: 8.5 }}>
      <Text style={{ width: 48, color: C.muted }}>{dayjs(date).format("DD-MM-YY")}</Text>
      <Text style={{ flex: 1, paddingRight: 14 }}>{text}</Text>
      <Text style={{ width: 76, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

/** From the books' balance to the bank's, with every entry that makes the difference. */
export function BrsDocument({ brs, account, company }: { brs: Brs; account: string; company: string }) {
  const day = dayjs(brs.asOn).format("D MMM YYYY");
  const verdict =
    brs.unexplained === null
      ? null
      : brs.unexplained
        ? { text: `₹ ${amount(brs.unexplained)} not explained`, color: C.red }
        : { text: "Reconciled", color: C.green };
  return (
    <Document title={`Bank reconciliation ${account}`} author={company}>
      <Page size="A4" style={sheet}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderBottomWidth: 1, borderColor: C.ink, paddingBottom: 7, marginBottom: 7 }}>
          <View>
            <Text style={{ ...bold, fontSize: 15, lineHeight: 1.25 }}>{company}</Text>
            <Text style={{ fontSize: 11 }}>
              Bank reconciliation of {account} on {day}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: C.muted }}>Amounts in ₹</Text>
            {verdict ? <Text style={{ ...bold, fontSize: 11, color: verdict.color }}>{verdict.text}</Text> : null}
          </View>
        </View>

        <Balance label="Balance as per books" value={brs.bookBalance} />
        {brsParts(brs).map((part) => (
          <View key={part.title}>
            {/* Never alone at the foot of a page. */}
            <View wrap={false} minPresenceAhead={32} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 7, paddingBottom: 2, paddingHorizontal: 6 }}>
              <Text style={bold}>{part.title}</Text>
              <Text style={{ ...bold, color: colorOf(part.total) }}>{signed(part.total)}</Text>
            </View>
            {part.items.map((item, i) => (
              <Item key={i} date={item.date} text={item.text} value={part.bothWays ? signed(item.amount) : amount(item.amount)} />
            ))}
          </View>
        ))}
        <View style={{ height: 6 }} />
        <Balance label="Balance as per bank, worked out" value={brs.workedOut} />
        {brs.bankBalance !== null ? <Balance label="Balance on the bank statement" value={brs.bankBalance} /> : null}

        <Foot note="Made with RNG Books. Dr: money in the bank as per the books." />
      </Page>
    </Document>
  );
}
