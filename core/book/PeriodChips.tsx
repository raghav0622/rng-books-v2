"use client";

import { Chip, Stack } from "@mui/material";
import { FyPeriod, PeriodChip } from "./periodFilter";

/** Whole year, quarters and months: one line to swipe on phones, wrapped on wide screens. */
export function PeriodChips({
  chips,
  value,
  onChange,
}: {
  chips: PeriodChip[];
  value: FyPeriod;
  onChange: (period: FyPeriod) => void;
}) {
  return (
    <Stack
      direction="row"
      gap={0.5}
      role="group"
      aria-label="Period"
      sx={{
        flexWrap: { sm: "wrap" },
        overflowX: "auto",
        pb: 0.5,
        WebkitOverflowScrolling: "touch",
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
      }}
    >
      {chips.map((chip) => (
        <Chip
          key={chip.id}
          label={chip.label}
          size="small"
          aria-pressed={chip.id === value.id}
          color={chip.id === value.id ? "primary" : "default"}
          variant={chip.id === value.id ? "filled" : "outlined"}
          onClick={() => onChange(chip.period)}
          sx={{ flexShrink: 0 }}
        />
      ))}
    </Stack>
  );
}