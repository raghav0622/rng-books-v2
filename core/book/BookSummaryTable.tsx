"use client";

import { currency } from "@/schema-utils";
import { ExpandLess, ExpandMore } from "@mui/icons-material";
import { Box, ButtonBase, Stack, Typography } from "@/components/ui";
import { useMemo, useState } from "react";
import { summarySides, type SummaryInput } from "../report-pdf/bookSummary";
import type { Line } from "../report-pdf/statementLines";
import { ruledOff } from "../theme/theme";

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
      <Typography sx={{ px: 1.25, py: 0.35, fontSize: 12, fontWeight: 600, color: "text.secondary", bgcolor: "#FAF9F7", borderBottom: "1px solid #F0EDE7" }}>{title}</Typography>
      {/* Long lists scroll inside, so the total stays in view; not on phones, where the page scrolls. */}
      <Box sx={{ flex: 1, maxHeight: { md: 220 }, overflowY: "auto", "& p": { fontSize: { xs: 13.5, md: 12 }, lineHeight: { xs: 1.8, md: 1.6 } } }}>
        {lines.map((line, index) => (
          <Stack
            key={line.name}
            direction="row"
            gap={1}
            sx={{ px: 1.25, py: 0.2, bgcolor: index % 2 ? "#FAF9F7" : "transparent" }}
          >
            <Typography noWrap title={line.name} sx={{ flex: 1, minWidth: 0, fontWeight: line.bold ? 650 : 450, color: line.bold ? "text.primary" : "#43382C" }}>
              {line.name}
            </Typography>
            <Typography sx={{ fontWeight: line.bold ? 650 : 500, whiteSpace: "nowrap" }}>
              {currency(line.balance).trim()}
            </Typography>
          </Stack>
        ))}
      </Box>
      <Stack direction="row" sx={{ px: 1.25, pt: 0.5, pb: 0.75, borderTop: "1px solid #D5CFC3", "& p": { fontSize: { xs: 13.5, md: 12.5 }, fontWeight: 700 } }}>
        <Typography sx={{ flex: 1 }}>Total</Typography>
        <Typography sx={ruledOff}>{currency(total).trim()}</Typography>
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
        <Typography sx={{ flex: 1, textAlign: "left", fontSize: { xs: 14, md: 13 }, fontWeight: 600 }}>
          Summary by book
          <Box component="span" sx={{ ml: 1, fontWeight: 400, color: "text.secondary" }}>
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
            "& > :first-of-type": { borderRight: { md: "1px solid #E6E2DA" }, borderBottom: { xs: "1px solid #E6E2DA", md: "none" } },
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
