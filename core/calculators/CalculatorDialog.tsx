"use client";

import { ButtonBase, CloseButton, Dialog, Menu, Stack, Typography } from "@/components/ui";
import { useCopy } from "@/core/book/BookDetails";
import { tokens } from "@/core/theme/theme";
import { remember, remembered } from "@/core/utils/remembered";
import { ExpandMore } from "@mui/icons-material";
import { DialogTitle, ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import { useEffect, useState } from "react";
import { CALCULATORS } from "./list";
import { type Answer, PlaceContext } from "./parts";

const KEY = "rng-books:calculator";

/** One calculator in a window. From an entry its answer goes into that entry, elsewhere into a new one. */
export function CalculatorDialog({ id: wanted, onClose, onUse }: { id?: string; onClose: () => void; onUse?: (answer: Answer) => void }) {
  const [id, setId] = useState(() => wanted ?? remembered<{ id: string }>(KEY)?.id);
  const calculator = CALCULATORS.find((one) => one.id === id) ?? CALCULATORS[0];
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { copy, snackbar } = useCopy();
  useEffect(() => remember(KEY, { id: calculator.id }), [calculator.id]);
  const { Part, name, icon } = calculator;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle component="div" sx={{ pb: 1 }}>
        <ButtonBase
          aria-haspopup="menu"
          aria-label={`${name}. Choose another calculator`}
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ ml: -1, px: 1, py: 0.5, gap: 0.75, borderRadius: "8px", font: "inherit", letterSpacing: "inherit", "&:hover": { bgcolor: tokens.hover }, "& svg": { fontSize: 21, color: tokens.brass } }}
        >
          {icon}
          <Typography component="h2" sx={{ font: "inherit" }}>{name}</Typography>
          <ExpandMore />
        </ButtonBase>
        <CloseButton onClick={onClose} />
      </DialogTitle>
      <PlaceContext.Provider value={{ id: calculator.id, name, icon, copy: (text, what) => void copy(text, what), window: { onClose, onUse } }}>
        <Part key={calculator.id} />
      </PlaceContext.Provider>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {CALCULATORS.map((one) => (
          <MenuItem key={one.id} selected={one.id === calculator.id} onClick={() => (setAnchor(null), setId(one.id))}>
            <ListItemIcon sx={{ "& svg": { fontSize: 20 } }}>{one.icon}</ListItemIcon>
            <ListItemText primary={one.name} />
          </MenuItem>
        ))}
      </Menu>
      <Stack>{snackbar}</Stack>
    </Dialog>
  );
}
