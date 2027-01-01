import { figure, heading, tokens } from "@/core/theme/theme";
import { Box, Stack, Typography } from "@/components/ui";

const CAME_IN = [
  ["Opening balance", "12,000.00"],
  ["SBI Savings", "20,000.00"],
  ["Rent received", "8,500.00"],
];
const WENT_OUT = [
  ["Grocery & Milk", "6,240.00"],
  ["Electricity", "2,860.00"],
  ["Closing balance", "31,400.00"],
];
const TOTAL = "40,500.00";

function Side({ title, word, lines, colour }: { title: string; word: string; lines: string[][]; colour: string }) {
  return (
    <Box sx={{ minWidth: 0, p: "10px 6px 6px", borderRadius: "18px", bgcolor: tokens.soft }}>
      <Typography component="div" sx={{ ...heading, px: 0.75, pb: 0.9, fontSize: 17, color: colour }}>
        {title}
      </Typography>
      <Box sx={{ display: "grid", gap: "4px" }}>
        {lines.map(([name, amount]) => (
          <Box key={name} sx={{ px: 1.25, py: 0.75, borderRadius: "12px", bgcolor: "#fff" }}>
            <Typography noWrap sx={{ fontSize: 13, lineHeight: 1.3, color: tokens.inkSoft }}>
              {/balance$/.test(name) ? name : `${word} ${name}`}
            </Typography>
            <Typography sx={{ ...figure, fontSize: 16, lineHeight: 1.25 }}>{amount}</Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ px: 1.25, pt: 1, pb: 0.75 }}>
        <Box component="span" sx={{ ...figure, position: "relative", display: "inline-block", pb: "7px", fontSize: 20, lineHeight: 1.2 }}>
          {TOTAL}
          {/* The two lines under a total: drawn once, as the page is ruled off. */}
          <Box
            component="span"
            sx={{
              position: "absolute",
              inset: "auto 0 0 0",
              height: 5,
              borderTop: `1px solid ${tokens.ink}`,
              borderBottom: `1px solid ${tokens.ink}`,
              transformOrigin: "left",
              animation: "rule-off .5s .45s cubic-bezier(.2,.7,.3,1) both",
              "@keyframes rule-off": { from: { transform: "scaleX(0)" } },
              "@media (prefers-reduced-motion: reduce)": { animation: "none" },
            }}
          />
        </Box>
      </Box>
    </Box>
  );
}

/** A made-up cash book of three lines a side, with both sides equal. */
export function LedgerPage() {
  return (
    <Box aria-hidden sx={{ width: "100%", maxWidth: 560, p: "6px", borderRadius: "24px", bgcolor: "#fff", boxShadow: "0 24px 48px -28px rgba(44,40,36,.35)" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ px: 1.5, pt: 1, pb: 1.25 }}>
        <Typography component="div" sx={{ ...heading, fontSize: 21 }}>Cash</Typography>
        <Typography component="div" sx={{ fontSize: 13.5, color: "text.secondary" }}>April 2026</Typography>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
        <Side title="Dr" word="From" lines={CAME_IN} colour="success.main" />
        <Side title="Cr" word="To" lines={WENT_OUT} colour="error.main" />
      </Box>
    </Box>
  );
}
