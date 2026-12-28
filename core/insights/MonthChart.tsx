"use client";

import { Box, ButtonBase } from "@/components/ui";
import { figure } from "@/core/theme/theme";
import { GREEN, GREEN_BAR, RED, RED_BAR, tokens } from "@/core/theme/tokens";
import type { MonthRow, Span } from "./flow";

const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const whole = (value: number) => (value ? rupees.format(Math.round(Math.abs(value))) : "–");
const withSign = (value: number) => (value ? (value > 0 ? "+" : "−") + whole(value) : "–");
const colourOf = (value: number) => (value > 0 ? GREEN : value < 0 ? RED : tokens.faint);

const STILL = "@media (prefers-reduced-motion: reduce)";
const bar = {
  position: "absolute",
  left: "50%",
  width: "44%",
  maxWidth: 24,
  transform: "translateX(-50%)",
  transition: "height .35s cubic-bezier(.3,1,.4,1), opacity .2s",
  animation: "rng-grow .45s cubic-bezier(.3,1,.4,1) both",
  "@keyframes rng-grow": { from: { height: 0 } },
  [STILL]: { transition: "none", animation: "none" },
} as const;

const inside = (span: Span | null, key: string) => !span || (key >= span.from && key <= span.to);

/**
 * The year's months: what came in stands on the line, what went out hangs from
 * it, and the sums are written with them. A month or a quarter is pressed to
 * see that part of the year alone, and once more for the whole year.
 */
export function MonthChart({ rows, span, onSpan }: { rows: MonthRow[]; span: Span | null; onSpan: (span: Span | null) => void }) {
  const most = { in: Math.max(...rows.map((row) => row.in), 0), out: Math.max(...rows.map((row) => row.out), 0) };
  const all = most.in + most.out || 1;
  const line = `${(most.in / all) * 100}%`;
  const quarters = Array.from({ length: Math.ceil(rows.length / 3) }, (_, index) => rows.slice(index * 3, index * 3 + 3));
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const press = (from: string, to: string) => onSpan(span?.from === from && span.to === to ? null : { from, to });

  return (
    <Box role="group" aria-label="Months of the year" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" }, gap: "6px" }}>
      {quarters.map((months, index) => {
        const [from, to] = [months[0].key, months[months.length - 1].key];
        const net = months.reduce((sum, row) => sum + row.net, 0);
        const chosen = !!span && span.from === from && span.to === to;
        return (
          <Box key={from} sx={{ minWidth: 0, p: "3px", borderRadius: "16px", bgcolor: tokens.soft }}>
            <ButtonBase
              aria-pressed={chosen}
              onClick={() => press(from, to)}
              sx={{ ...figure, display: "flex", justifyContent: "space-between", gap: 1, width: "100%", px: 1, py: "4px", borderRadius: "11px", fontSize: { xs: 13, md: 14 }, lineHeight: 1.4, bgcolor: chosen ? "#fff" : undefined, boxShadow: chosen ? `inset 0 0 0 2px ${tokens.earth}` : undefined, "&:hover": { bgcolor: "#fff" } }}
            >
              <span>Q{index + 1}</span>
              <Box component="span" sx={{ color: colourOf(net) }}>{withSign(net)}</Box>
            </ButtonBase>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
              {months.map((row) => {
                const on = inside(span, row.key);
                const picked = !!span && on && !chosen;
                return (
                  <ButtonBase
                    key={row.key}
                    aria-pressed={!!span && span.from === row.key && span.to === row.key}
                    aria-label={`${row.label}: in ${whole(row.in)}, out ${whole(row.out)}, left ${withSign(row.net)}`}
                    onClick={() => press(row.key, row.key)}
                    sx={{
                      ...figure,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "stretch",
                      minWidth: 0,
                      py: "5px",
                      borderRadius: "12px",
                      textAlign: "center",
                      fontSize: { xs: 12, md: 13 },
                      lineHeight: 1.3,
                      "@media (max-width: 359.95px)": { fontSize: 10.5 },
                      bgcolor: picked ? "#fff" : undefined,
                      boxShadow: picked ? `inset 0 0 0 2px ${tokens.earth}` : undefined,
                      "&:hover": { bgcolor: "#fff" },
                    }}
                  >
                    <Box component="span" sx={{ fontWeight: row.key === thisMonth ? 750 : 600, color: row.key === thisMonth || picked ? "text.primary" : "text.secondary" }}>{row.label.slice(0, 3)}</Box>
                    <Box component="span" sx={{ color: row.in ? GREEN : tokens.faint }}>{whole(row.in)}</Box>
                    <Box component="span" aria-hidden sx={{ position: "relative", height: { xs: 62, md: 104 }, my: "3px", opacity: on ? 1 : 0.4, transition: "opacity .2s" }}>
                      <Box component="span" style={{ bottom: `calc(100% - ${line})`, height: `${(row.in / all) * 100}%` }} sx={{ ...bar, borderRadius: "4px 4px 0 0", bgcolor: GREEN_BAR }} />
                      <Box component="span" style={{ top: line }} sx={{ position: "absolute", left: 0, right: 0, height: "1px", bgcolor: tokens.lineStrong }} />
                      <Box component="span" style={{ top: `calc(${line} + 1px)`, height: `${(row.out / all) * 100}%` }} sx={{ ...bar, borderRadius: "0 0 4px 4px", bgcolor: RED_BAR }} />
                    </Box>
                    <Box component="span" sx={{ color: row.out ? RED : tokens.faint }}>{whole(row.out)}</Box>
                    <Box component="span" sx={{ mt: "1px", fontWeight: 750, color: colourOf(row.net) }}>{withSign(row.net)}</Box>
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
