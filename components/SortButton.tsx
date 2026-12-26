"use client";

import { Check, SwapVert } from "@mui/icons-material";
import { IconButton, ListItemText, Menu, MenuItem } from "@mui/material";
import { useState } from "react";

/** Phones have no column headings to press: this picks the order of a list. */
export function SortButton<Value extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly (readonly [Value, string])[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const current = options.find(([key]) => key === value)?.[1];
  return (
    <>
      <IconButton
        aria-label={`Sort: ${current}`}
        aria-haspopup="menu"
        onClick={(event) => setAnchor(event.currentTarget)}
        // Darker while the list is not in its usual order.
        sx={{ display: { md: "none" }, width: 40, height: 40, flexShrink: 0, border: 1, borderColor: "divider", bgcolor: value === options[0][0] ? "#fff" : "#E4E4E7", color: "text.primary" }}
      >
        <SwapVert fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 230 } } }}
      >
        {options.map(([key, label]) => (
          <MenuItem
            key={key}
            selected={key === value}
            onClick={() => {
              setAnchor(null);
              onChange(key);
            }}
          >
            <ListItemText>{label}</ListItemText>
            {key === value ? <Check fontSize="small" sx={{ ml: 1.5 }} /> : null}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
