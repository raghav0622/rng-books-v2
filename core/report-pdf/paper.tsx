import { Text } from "@react-pdf/renderer";

/** What the small PDFs share: the letter to a party and the bank reconciliation. */
export const C = {
  ink: "#27272A",
  text: "#3F3F46",
  muted: "#71717A",
  faint: "#A1A1AA",
  line: "#D4D4D8",
  soft: "#F4F4F5",
  green: "#15803D",
  red: "#B42318",
};
export const bold = { fontWeight: "bold", color: C.ink } as const;

const figures = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "never" });
export const amount = (value: number) => figures.format(value);

export const sheet = {
  paddingTop: 34,
  paddingBottom: 40,
  paddingHorizontal: 40,
  fontSize: 9.5,
  fontFamily: "Roboto",
  color: C.text,
  lineHeight: 1.4,
} as const;

/** At the foot of every page; the number only when there is more than one. */
export function Foot({ note }: { note: string }) {
  const small = { position: "absolute", left: 40, color: C.faint, fontSize: 7.5 } as const;
  return (
    <>
      <Text style={{ ...small, bottom: 20 }} fixed>
        {note}
      </Text>
      {/* From the top: placed from the bottom, a text made for each page does not show with a line height. */}
      <Text
        style={{ ...small, top: 808.4, right: 40, textAlign: "right" }}
        render={({ pageNumber, totalPages }) => (totalPages > 1 ? `Page ${pageNumber} of ${totalPages}` : "")}
        fixed
      />
    </>
  );
}
