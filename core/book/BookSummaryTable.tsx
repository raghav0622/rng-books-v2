"use client";

import { currency } from "@/schema-utils";
import { ExpandLess, ExpandMore } from "@mui/icons-material";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { useMemo, useState } from "react";
import { summarySides, type SummaryInput } from "../report-pdf/bookSummary";
import type { Line } from "../report-pdf/statementLines";

const KEY = "rng-books:book-summary-open";
/** As it was left; at first open, but on a phone closed: the entries come first there. */
function startsOpen() {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? saved === "1" : !window.matchMedia("(max-width:899.95px)").matches;
  } catch {
    return true;
  }
}

function Side({ title, lines, total }: { title: string; lines: Line[]; total: number }) {
  return (
    <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
      <Stack direction="row" sx={{ px: 1.25, py: 0.4, bgcolor: "#F4F4F5" }}>
        <Typography sx={{ flex: 1, fontSize: 10, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", color: "text.secondary" }}>{title}</Typography>
        <Typography sx={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", color: "text.secondary" }}>₹</Typography>
      </Stack>
      {/* Long lists scroll inside, so the total stays in view; not on phones, where the page scrolls. */}
      <Box sx={{ flex: 1, maxHeight: { md: 220 }, overflowY: "auto", "& p": { fontSize: { xs: 13.5, md: 12 }, lineHeight: { xs: 1.8, md: 1.6 } } }}>
        {lines.map((line, index) => (
          <Stack
            key={line.name}
            direction="row"
            gap={1}
            sx={{ px: 1.25, py: 0.2, bgcolor: index % 2 ? "#FAFAFA" : "transparent" }}
          >
            <Typography noWrap title={line.name} sx={{ flex: 1, minWidth: 0, fontWeight: line.bold ? 700 : 500, color: line.bold ? "text.primary" : "#3F3F46" }}>
              {line.name}
            </Typography>
            <Typography sx={{ fontWeight: line.bold ? 700 : 500, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
              {currency(line.balance).trim()}
            </Typography>
          </Stack>
        ))}
      </Box>
      <Stack direction="row" sx={{ px: 1.25, py: 0.4, borderTop: "1px solid #D4D4D8" }}>
        <Typography sx={{ flex: 1, fontSize: 12, fontWeight: 800 }}>Total</Typography>
        <Typography sx={{ fontSize: 12, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{currency(total).trim()}</Typography>
      </Stack>
    </Box>
  );
}

/** The period of a book as a T-account: Dr left, Cr right, one line per other book. */
export function BookSummaryTable(props: SummaryInput) {
  const { bookId, kind, entries, opening, closing, names } = props;
  const sides = useMemo(
    () => summarySides({ bookId, kind, entries, opening, closing, names }),
    [bookId, kind, entries, opening, closing, names]
  );
  const [open, setOpen] = useState(startsOpen);
  const toggle = () => {
    setOpen((value) => {
      try {
        localStorage.setItem(KEY, value ? "0" : "1");
      } catch {}
      return !value;
    });
  };

  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 3, bgcolor: "background.paper", overflow: "hidden" }}>
      <ButtonBase onClick={toggle} aria-expanded={open} sx={{ width: "100%", minHeight: { xs: 40, md: 30 }, justifyContent: "flex-start", px: 1.25, gap: 1 }}>
        <Typography sx={{ flex: 1, textAlign: "left", fontSize: { xs: 13.5, md: 12.5 }, fontWeight: 700, color: "text.secondary" }}>
          Summary by book
          <Box component="span" sx={{ ml: 1, fontWeight: 500 }}>
            {sides.left.length} Dr, {sides.right.length} Cr
          </Box>
        </Typography>
        {open ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
      </ButtonBase>
      {open ? (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
            borderTop: 1,
            borderColor: "divider",
            "& > :first-of-type": { borderRight: { md: "1px solid #E4E4E7" }, borderBottom: { xs: "1px solid #E4E4E7", md: "none" } },
          }}
        >
          <Side title="Dr" lines={sides.left} total={sides.leftTotal} />
          <Side title="Cr" lines={sides.right} total={sides.rightTotal} />
        </Box>
      ) : null}
      {Math.abs(sides.leftTotal - sides.rightTotal) > 0.005 ? (
        <Typography variant="caption" color="error.main" component="div" sx={{ px: 1.5, py: 0.75, borderTop: 1, borderColor: "divider" }}>
          Dr and Cr totals differ by {currency(Math.abs(sides.leftTotal - sides.rightTotal))}. Open Check books to find the entry.
        </Typography>
      ) : null}
    </Box>
  );
}
