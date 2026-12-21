import { Document, Page, Text, View } from "@react-pdf/renderer";
import dayjs from "dayjs";
import type { Brs } from "./brs";
import type { BrsPart } from "./BrsView";

const money = (value: number) =>
  "Rs. " + Math.abs(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const drCr = (value: number) => `${money(value)} ${value >= 0 ? "Dr" : "Cr"}`;

function Row({ label, value, bold, indent }: { label: string; value: string; bold?: boolean; indent?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 2, paddingLeft: indent ? 12 : 0 }}>
      <Text style={{ fontWeight: bold ? "bold" : "normal", maxWidth: "75%", color: indent ? "#52525B" : "#18181B" }}>{label}</Text>
      <Text style={{ fontWeight: bold ? "bold" : "normal", color: indent ? "#52525B" : "#18181B" }}>{value}</Text>
    </View>
  );
}

/** One-page bank reconciliation statement. */
export function BrsDocument({ brs, account, company, parts }: { brs: Brs; account: string; company: string; parts: BrsPart[] }) {
  return (
    <Document title={`BRS ${account}`}>
      <Page size="A4" style={{ padding: 36, fontSize: 9, fontFamily: "Roboto", color: "#18181B", lineHeight: 1.35 }}>
        <Text style={{ fontSize: 13, fontWeight: "bold" }}>{company}</Text>
        <Text style={{ fontSize: 11, marginTop: 2 }}>Bank Reconciliation Statement · {account}</Text>
        <Text style={{ color: "#71717A", marginTop: 2, marginBottom: 12 }}>
          As on {dayjs(brs.asOn).format("DD MMM YYYY")} · made {dayjs().format("DD MMM YYYY, hh:mm A")}
        </Text>
        <View style={{ borderTopWidth: 1, borderColor: "#D4D4D8", paddingTop: 4 }}>
          <Row label="Balance as per books" value={drCr(brs.bookBalance)} bold />
        </View>
        {parts.map((part) => (
          <View key={part.title} style={{ borderTopWidth: 0.5, borderColor: "#E4E4E7", marginTop: 4, paddingTop: 2 }} wrap={false}>
            <Row
              label={part.title}
              value={(part.sign > 0 ? "+ " : "- ") + money(part.items.reduce((sum, item) => sum + item.amount, 0))}
            />
            {part.items.map((item, index) => (
              <Row key={index} indent label={`${dayjs(item.date).format("DD-MM-YY")}  ${item.text}`} value={money(item.amount)} />
            ))}
          </View>
        ))}
        <View style={{ borderTopWidth: 1, borderColor: "#D4D4D8", marginTop: 6, paddingTop: 4 }}>
          <Row label="Balance as per bank (worked out)" value={drCr(brs.workedOut)} bold />
          {brs.bankBalance !== null ? <Row label="Balance on the bank statement" value={drCr(brs.bankBalance)} /> : null}
          {brs.unexplained !== null && brs.unexplained !== 0 ? (
            <Row label="Not explained" value={money(brs.unexplained)} bold />
          ) : null}
        </View>
        <Text style={{ position: "absolute", bottom: 24, left: 36, right: 36, color: "#A1A1AA", fontSize: 7.5 }}>
          Made with RNG Books. Dr: money in the bank as per the books.
        </Text>
      </Page>
    </Document>
  );
}
