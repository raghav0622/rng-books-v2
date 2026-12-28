"use client";

import { Box, ButtonBase } from "@/components/ui";
import { figure } from "@/core/theme/theme";
import { GREEN, GREEN_BAR, RED, RED_BAR, tokens } from "@/core/theme/tokens";
import { type BookKind, drCr } from "../utils/drcr";
import { shortSum } from "../utils/shortSum";
import { type BookMonth, monthName, periodWords, quartersOf } from "./bookMonths";
import type { FyPeriod } from "./periodFilter";

export const WHOLE_YEAR: FyPeriod = { kind: "fy", id: "fy" };

const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const whole = (value: number) => (value ? rupees.format(Math.round(Math.abs(value))) : "–");
/** About how wide a sum is, in the letters of the months. */
const wide = (sum: string) => sum.length * 6.4 - (sum.split(",").length - 1) * 3.6;

const STILL = "@media (prefers-reduced-motion: reduce)";
/** Where a month is wide enough for them, its sums are written with it, and at the start of the line what each is. */
const ROOMY = "@container (min-width: 540px)";
const written = { display: "none", [ROOMY]: { display: "block" } } as const;
/** In full where the longest of them has room in a month, and short where it has not. */
const Sum = ({ value }: { value: number }) => (
  <>
    <span data-sum="short">{shortSum(value)}</span>
    <span data-sum="full">{whole(value)}</span>
  </>
);
const BARS = { height: { xs: 44, md: 50 }, my: "2px" } as const;
const bar = {
  position: "absolute",
  left: "50%",
  width: "42%",
  maxWidth: 20,
  transform: "translateX(-50%)",
  animation: "rng-bar .4s cubic-bezier(.3,1,.4,1) both",
  "@keyframes rng-bar": { from: { height: 0 } },
  [STILL]: { animation: "none" },
} as const;
const picked = { bgcolor: "#fff", boxShadow: `inset 0 0 0 2px ${tokens.earth}` } as const;

/**
 * The year of a book in one line. What took it up stands on the line, what took
 * it down hangs from it, and where there is room the sums and the balance at the
 * end of each month are written with them. A month or a quarter is pressed to see
 * that time alone, and once more for the whole year.
 */
export function MonthStrip({ months, kind, period, onPeriod }: { months: BookMonth[]; kind: BookKind; period: FyPeriod; onPeriod: (period: FyPeriod) => void }) {
  const most = { in: Math.max(...months.map((month) => month.in), 0), out: Math.max(...months.map((month) => month.out), 0) };
  const all = most.in + most.out;
  if (!all) return null;
  const line = `${(most.in / all) * 100}%`;
  const [up, down] = [drCr(1, kind), drCr(-1, kind)];
  const press = (next: FyPeriod) => onPeriod(next.id === period.id ? WHOLE_YEAR : next);
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const widest = Math.max(...months.flatMap((month) => [month.in, month.out, month.closing ?? 0]).map((sum) => wide(whole(sum))));
  const inFull = `@container (min-width: ${Math.ceil(months.length * (widest + 6) + 88)}px)`;

  return (
    <Box role="group" aria-label="Months of the year" sx={{ containerType: "inline-size", display: "flex", gap: "4px", "& [data-sum=full]": { display: "none" }, [inFull]: { "& [data-sum=full]": { display: "inline" }, "& [data-sum=short]": { display: "none" } } }}>
      <Box aria-hidden sx={{ display: "none", flexDirection: "column", justifyContent: "flex-end", flexShrink: 0, pb: "5px", pr: "2px", fontSize: 12, lineHeight: 1.3, color: "text.secondary", [ROOMY]: { display: "flex" } }}>
        <span>{up}</span>
        <Box component="span" sx={BARS} />
        <span>{down}</span>
        <span>Balance</span>
      </Box>
      {quartersOf(months).map(({ id, months: three }) => (
        <Box key={id} style={{ flexGrow: three.length }} sx={{ flexBasis: 0, minWidth: 0, p: "2px", borderRadius: "13px", bgcolor: "rgba(255,255,255,.55)" }}>
          <ButtonBase
            aria-pressed={period.id === id}
            aria-label={`${id.toUpperCase()}, ${periodWords({ kind: "quarter", id })}`}
            onClick={() => press({ kind: "quarter", id })}
            sx={{ ...figure, width: "100%", minHeight: { xs: 24, md: 22 }, borderRadius: "10px", fontSize: 12.5, lineHeight: 1, color: "text.secondary", "&:hover": { bgcolor: "#fff" }, ...(period.id === id ? { ...picked, color: "text.primary" } : null) }}
          >
            {id.toUpperCase()}
          </ButtonBase>
          <Box sx={{ display: "grid" }} style={{ gridTemplateColumns: `repeat(${three.length}, minmax(0, 1fr))` }}>
            {three.map((month) => {
              const chosen = period.id === month.key;
              const within = period.kind === "fy" || period.id === id || chosen;
              const balance = month.closing === null ? "" : `, balance ${whole(month.closing)} ${drCr(month.closing, kind)}`;
              const words = `${monthName(month.key)}: ${up} ${whole(month.in)}, ${down} ${whole(month.out)}${balance}`;
              return (
                <ButtonBase
                  key={month.key}
                  aria-pressed={chosen}
                  aria-label={words}
                  title={words}
                  onClick={() => press({ kind: "month", id: month.key })}
                  sx={{ ...figure, display: "block", minWidth: 0, py: "3px", borderRadius: "10px", textAlign: "center", fontSize: 12, lineHeight: 1.3, whiteSpace: "nowrap", "&:hover": { bgcolor: "#fff" }, ...(chosen ? picked : null) }}
                >
                  <Box component="span" sx={{ display: "block", ...(month.key === thisMonth || chosen ? { fontWeight: 750, color: "text.primary" } : { color: "text.secondary" }) }}>{month.label}</Box>
                  <Box component="span" sx={{ ...written, color: month.in ? GREEN : tokens.faint }}>{month.in ? <Sum value={month.in} /> : "–"}</Box>
                  <Box component="span" aria-hidden sx={{ display: "block", position: "relative", ...BARS, opacity: within ? 1 : 0.35, transition: "opacity .2s" }}>
                    <Box component="span" style={{ bottom: `calc(100% - ${line})`, height: month.in ? `max(2px, ${(month.in / all) * 100}%)` : 0 }} sx={{ ...bar, borderRadius: "3px 3px 0 0", bgcolor: GREEN_BAR }} />
                    <Box component="span" style={{ top: line }} sx={{ position: "absolute", left: 0, right: 0, height: "1px", bgcolor: tokens.lineStrong }} />
                    <Box component="span" style={{ top: `calc(${line} + 1px)`, height: month.out ? `max(2px, ${(month.out / all) * 100}%)` : 0 }} sx={{ ...bar, borderRadius: "0 0 3px 3px", bgcolor: RED_BAR }} />
                  </Box>
                  <Box component="span" sx={{ ...written, color: month.out ? RED : tokens.faint }}>{month.out ? <Sum value={month.out} /> : "–"}</Box>
                  <Box component="span" sx={{ ...written, fontWeight: 750, color: month.closing ? (month.closing > 0 ? GREEN : RED) : tokens.faint }}>{month.closing === null ? "–" : month.closing ? <Sum value={month.closing} /> : "0"}</Box>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
