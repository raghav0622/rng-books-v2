"use client";

import { Check, SwapVert } from "@mui/icons-material";
import { ListItemText, MenuItem } from "@mui/material";
import { ButtonBase, IconButton, Menu } from "@/components/ui";
import { framed, tokens } from "@/core/theme/theme";
import { useState } from "react";

/** The order of a list that has no column headings to press. `named` says the order, where there is room for it. */
export function SortButton<Value extends string>({
  named,
  options,
  value,
  onChange,
}: {
  named?: boolean;
  options: readonly (readonly [Value, string])[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const current = options.find(([key]) => key === value)?.[1];
  return (
    <>
      {named ? (
        <ButtonBase
          aria-label={`Sort: ${current}`}
          aria-haspopup="menu"
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ ...framed, width: "auto", pl: 1.25, pr: 1.75, gap: 0.75, fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}
        >
          <SwapVert fontSize="small" />
          {current}
        </ButtonBase>
      ) : (
        <IconButton
          aria-label={`Sort: ${current}`}
          aria-haspopup="menu"
          onClick={(event) => setAnchor(event.currentTarget)}
          // Darker while the list is not in its usual order.
          sx={[framed, value !== options[0][0] && { backgroundColor: tokens.softOver }]}
        >
          <SwapVert fontSize="small" />
        </IconButton>
      )}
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
