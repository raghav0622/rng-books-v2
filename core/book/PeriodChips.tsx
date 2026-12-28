"use client";

import { Divider } from "@mui/material";
import { ButtonBase, Stack } from "@/components/ui";
import { chosen, tokens } from "@/core/theme/theme";
import { Fragment } from "react";
import { FyPeriod, PeriodChip } from "./periodFilter";

/** Whole year, quarters and months in one strip; where it does not fit it is swiped. */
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
      role="group"
      aria-label="Period"
      sx={{
        alignSelf: "flex-start",
        maxWidth: "100%",
        p: "3px",
        gap: "2px",
        border: `1px solid ${tokens.edge}`,
        borderRadius: "9px",
        bgcolor: "background.paper",
        overflowX: "auto",
        WebkitOverflowScrolling: "touch",
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
      }}
    >
      {chips.map((chip, index) => {
        const active = chip.id === value.id;
        return (
          <Fragment key={chip.id}>
            {index && chip.period.kind !== chips[index - 1].period.kind ? <Divider orientation="vertical" flexItem sx={{ my: 0.6, mx: "2px" }} /> : null}
            <ButtonBase
              aria-pressed={active}
              onClick={() => onChange(chip.period)}
              sx={{
                flexShrink: 0,
                height: { xs: 34, md: 28 },
                px: { xs: 1.4, md: 1.05 },
                borderRadius: "6px",
                fontSize: { xs: 14, md: 13 },
                fontWeight: 600,
                transition: "background-color .15s, color .15s",
                ...(active ? chosen : { color: "#5C5245", "&:hover": { bgcolor: tokens.hover, color: "text.primary" } }),
                "&:focus-visible": { outlineOffset: active ? 1 : -2 },
              }}
            >
              {chip.label}
            </ButtonBase>
          </Fragment>
        );
      })}
    </Stack>
  );
}
