"use client";

import { Chip, Stack } from "@mui/material";
import { FyPeriod, PeriodChip } from "./periodFilter";

export function PeriodChips({
  chips,
  value,
  onChange,
}: {
  chips: PeriodChip[];
  value: FyPeriod;
  onChange: (period: FyPeriod) => void;
}) {
  const activeId =
    value.kind === "fy"
      ? "fy"
      : value.kind === "quarter"
        ? value.id
        : value.id;

  return (
    <Stack
      direction="row"
      spacing={0.5}
      sx={{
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
          color={chip.id === activeId ? "primary" : "default"}
          variant={chip.id === activeId ? "filled" : "outlined"}
          onClick={() => onChange(chip.period)}
          sx={{ flexShrink: 0 }}
        />
      ))}
    </Stack>
  );
}