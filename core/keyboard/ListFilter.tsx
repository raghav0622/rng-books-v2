"use client";

import { Close, FilterList } from "@mui/icons-material";
import { IconButton, InputAdornment, TextField } from "@mui/material";

/** True when every typed word is somewhere in the row's text. */
export function rowMatches(filter: string, ...parts: unknown[]) {
  const words = filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = parts
    .filter((part) => part !== null && part !== undefined)
    .join(" ")
    .toLowerCase()
    .replace(/,/g, "");
  return words.every((word) => text.includes(word.replace(/,/g, "")));
}

/**
 * Filter box for a list of entries. "/" jumps here from anywhere on the page;
 * ↓ or Enter goes to the first entry, Esc clears it.
 */
export function ListFilter({
  value,
  onChange,
  placeholder = "Filter entries",
  count,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  count?: number;
}) {
  return (
    <TextField
      size="small"
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          if (value) {
            event.preventDefault();
            event.stopPropagation();
            onChange("");
          } else {
            (event.target as HTMLInputElement).blur();
          }
        } else if (event.key === "ArrowDown" || event.key === "Enter") {
          const first = Array.from(document.querySelectorAll<HTMLElement>("[data-entry-row]")).find(
            (row) => row.offsetParent !== null
          );
          if (first) {
            event.preventDefault();
            first.focus();
          }
        }
      }}
      inputProps={{ "data-list-filter": true, "aria-label": placeholder }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <FilterList fontSize="small" />
          </InputAdornment>
        ),
        endAdornment: value ? (
          <InputAdornment position="end">
            {count !== undefined ? (
              <span style={{ fontSize: 12, color: "#71717A", marginRight: 4, whiteSpace: "nowrap" }}>
                {count} found
              </span>
            ) : null}
            <IconButton size="small" aria-label="Clear filter" onClick={() => onChange("")}>
              <Close fontSize="inherit" />
            </IconButton>
          </InputAdornment>
        ) : (
          <InputAdornment position="end">
            <span
              style={{ fontSize: 11, fontWeight: 700, color: "#71717A", border: "1px solid #E4E4E7", borderRadius: 4, padding: "0 5px" }}
            >
              /
            </span>
          </InputAdornment>
        ),
      }}
      sx={{ width: { xs: "100%", sm: 320 }, bgcolor: "background.paper", borderRadius: 2 }}
    />
  );
}
