"use client";

import { Box, ButtonBase } from "@/components/ui";
import { chosen, tokens } from "@/core/theme/theme";
import type { FyPeriod, PeriodChip } from "./periodFilter";

/** So wide the year, its quarters and its months stand in one line. */
const ROOMY = "@container (min-width: 620px)";

/** The whole year, a quarter or a month. All of them are in sight: in two lines where one is too short. */
export function PeriodChips({ chips, value, onChange }: { chips: PeriodChip[]; value: FyPeriod; onChange: (period: FyPeriod) => void }) {
  const months = chips.filter((chip) => chip.period.kind === "month");
  const button = (chip: PeriodChip) => {
    const active = chip.id === value.id;
    return (
      <ButtonBase
        key={chip.id}
        aria-pressed={active}
        onClick={() => onChange(chip.period)}
        sx={{
          flex: "1 1 auto",
          minWidth: 0,
          height: { xs: 34, md: 30 },
          px: 0.25,
          borderRadius: "9px",
          fontSize: "clamp(11.5px, 3.5cqw, 13.5px)",
          fontWeight: 600,
          whiteSpace: "nowrap",
          transition: "background-color .15s, color .15s",
          [ROOMY]: { px: 1.15 },
          ...(active ? chosen : { color: tokens.inkSoft, "&:hover": { bgcolor: "#fff", color: "text.primary" } }),
        }}
      >
        {chip.label}
      </ButtonBase>
    );
  };
  return (
    <Box sx={{ containerType: "inline-size", width: "100%" }}>
      <Box role="group" aria-label="Period" sx={{ display: "grid", gap: "2px", p: "3px", borderRadius: "12px", bgcolor: tokens.soft, [ROOMY]: { display: "flex", width: "fit-content" } }}>
        <Box sx={{ display: "flex", gap: "2px" }}>{chips.filter((chip) => chip.period.kind !== "month").map(button)}</Box>
        <Box sx={{ display: "grid", gap: "2px", [ROOMY]: { display: "flex" } }} style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}>
          {months.map(button)}
        </Box>
      </Box>
    </Box>
  );
}
