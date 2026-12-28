import { tokens } from "@/core/theme/theme";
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

function Side({ title, word, lines }: { title: string; word: string; lines: string[][] }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography component="div" sx={{ px: 1.75, py: 0.75, fontSize: 13, fontWeight: 600, color: "text.secondary", borderBottom: `1px solid ${tokens.line}` }}>
        {title}
      </Typography>
      {lines.map(([name, amount]) => (
        <Stack key={name} direction="row" justifyContent="space-between" gap={1.5} sx={{ px: 1.75, py: 0.75, fontSize: 14, borderBottom: `1px solid ${tokens.hover}` }}>
          <Typography component="span" noWrap sx={{ fontSize: "inherit" }}>
            <Box component="span" sx={{ color: "text.secondary" }}>{word}</Box> {name}
          </Typography>
          <Typography component="span" sx={{ fontSize: "inherit", fontWeight: 500 }}>{amount}</Typography>
        </Stack>
      ))}
      <Stack direction="row" justifyContent="flex-end" sx={{ px: 1.75, pt: 1, pb: 1.5 }}>
        <Box component="span" sx={{ position: "relative", pb: "7px", fontSize: 15, fontWeight: 700 }}>
          {TOTAL}
          {/* The two lines under a total: drawn once, as the page is ruled off. */}
          <Box
            component="span"
            sx={{
              position: "absolute",
              inset: "auto 0 0 0",
              height: 4,
              borderTop: `1px solid ${tokens.brass}`,
              borderBottom: `1px solid ${tokens.brass}`,
              transformOrigin: "left",
              animation: "rule-off .5s .45s cubic-bezier(.2,.7,.3,1) both",
              "@keyframes rule-off": { from: { transform: "scaleX(0)" } },
              "@media (prefers-reduced-motion: reduce)": { animation: "none" },
            }}
          />
        </Box>
      </Stack>
    </Box>
  );
}

/** A made-up cash book of three lines a side, with both sides equal. */
export function LedgerPage() {
  return (
    <Box
      aria-hidden
      sx={{ width: "100%", maxWidth: 560, color: "text.primary", bgcolor: "#fff", borderRadius: "10px", boxShadow: "0 1px 0 rgba(255,255,255,.5) inset, 0 24px 48px -20px rgba(24,16,6,.6)", overflow: "hidden" }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ px: 1.75, py: 1.25, borderBottom: `1px solid ${tokens.lineStrong}` }}>
        <Typography component="div" sx={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.015em" }}>Cash</Typography>
        <Typography component="div" sx={{ fontSize: 13, color: "text.secondary" }}>April 2026</Typography>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", "& > :first-of-type": { borderRight: `1px solid ${tokens.lineStrong}` } }}>
        <Side title="Dr" word="By" lines={CAME_IN} />
        <Side title="Cr" word="To" lines={WENT_OUT} />
      </Box>
    </Box>
  );
}
