"use client";

import { Close, FilterList } from "@mui/icons-material";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { KeyboardOnly } from "./hasKeyboard";

/** The list follows this long after the last key, not after every key. */
const PAUSE = 140;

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
  // What is typed shows at once; the list (hundreds of rows) follows when the
  // typing pauses and gives way to the next key.
  const [text, setText] = useState(value);
  const [, startTransition] = useTransition();
  const timer = useRef(0);
  const sent = useRef(value);
  useEffect(() => {
    // Changed from outside (another book was opened): show that.
    if (value === sent.current) return;
    window.clearTimeout(timer.current);
    sent.current = value;
    setText(value);
  }, [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const send = (next: string) => {
    window.clearTimeout(timer.current);
    if (next === sent.current) return;
    sent.current = next;
    onChange(next);
  };
  const type = (next: string) => {
    setText(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => startTransition(() => send(next)), PAUSE);
  };
  const clear = () => {
    setText("");
    send("");
  };

  return (
    <TextField
      size="small"
      value={text}
      placeholder={placeholder}
      onChange={(event) => type(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          if (text) {
            event.preventDefault();
            event.stopPropagation();
            clear();
          } else {
            (event.target as HTMLInputElement).blur();
          }
        } else if (event.key === "ArrowDown" || event.key === "Enter") {
          flushSync(() => send(text));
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
        endAdornment: text ? (
          <InputAdornment position="end">
            {count !== undefined && value ? (
              <span style={{ fontSize: 12, color: "#71717A", marginRight: 4, whiteSpace: "nowrap" }}>
                {count} found
              </span>
            ) : null}
            <IconButton size="small" aria-label="Clear filter" onClick={clear}>
              <Close fontSize="inherit" />
            </IconButton>
          </InputAdornment>
        ) : (
          <InputAdornment position="end">
            <KeyboardOnly><span
              style={{ fontSize: 11, fontWeight: 700, color: "#71717A", border: "1px solid #E4E4E7", borderRadius: 4, padding: "0 5px" }}
            >
              /
            </span></KeyboardOnly>
          </InputAdornment>
        ),
      }}
      sx={{ width: { xs: "100%", sm: 320 }, flexShrink: 1, minWidth: 0, bgcolor: "background.paper", borderRadius: 3 }}
    />
  );
}
