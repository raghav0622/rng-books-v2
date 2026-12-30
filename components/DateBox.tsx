"use client";

import { useHasMouse } from "@/core/keyboard/hasKeyboard";
import { daysFromKey, parseSmartDate, stepDate } from "@/core/voucher/keyboardEntry";
import { CalendarMonthOutlined } from "@mui/icons-material";
import { InputAdornment, SxProps, TextField, Theme } from "@mui/material";
import dayjs from "dayjs";
import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";

const SHOWN = "DD-MM-YY";
const inYear = (date: Date) => {
  const from = dayjs(date).subtract(3, "month").startOf("year").month(3);
  return { fyStart: from.toDate(), fyEnd: from.add(1, "year").subtract(1, "day").toDate() };
};

/**
 * A date to type the short way ("5", "5/4", "t"), to move with ↑ and ↓ or to
 * pick; a tap anywhere on it opens the phone's own calendar.
 */
export function DateBox({
  label,
  value,
  onChange,
  min,
  max,
  error,
  sx,
}: {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  min?: Date;
  max?: Date;
  error?: string | null;
  sx?: SxProps<Theme>;
}) {
  const typing = useHasMouse();
  const [text, setText] = useState<string | null>(null);
  const read = (words: string) => parseSmartDate(words, { ...inYear(value ?? new Date()), base: value ?? undefined });
  const wrong = text !== null && !read(text) ? "Not a date" : null;
  const day = (date?: Date | null) => (date ? dayjs(date).format("YYYY-MM-DD") : undefined);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const box = event.currentTarget;
    const marked = box.selectionStart === 0 && box.selectionEnd === box.value.length;
    const days = !typing || !value || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ? 0 : daysFromKey(event.key, marked);
    if (!days) return;
    event.preventDefault();
    setText(null);
    onChange(stepDate(value!, days, { fyStart: min, fyEnd: max }));
    setTurn((now) => now + 1);
  };
  /** Goes up with each key that moves the date: then all of it is marked again, for the next one. */
  const [turn, setTurn] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (turn) input.current?.select();
  }, [turn]);

  const calendar = (
    <input
      type="date"
      aria-label={typing ? `${label}, calendar` : label}
      tabIndex={typing ? -1 : 0}
      value={day(value) ?? ""}
      min={day(min)}
      max={day(max)}
      onChange={(event) => {
        if (!event.target.value) return;
        setText(null);
        onChange(dayjs(event.target.value).toDate());
      }}
      onClick={(event) => {
        try {
          event.currentTarget.showPicker();
        } catch {
          // Opens by itself where it cannot be asked to.
        }
      }}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, border: 0, cursor: "pointer" }}
    />
  );

  return (
    <TextField
      size="small"
      label={label}
      inputRef={input}
      value={text ?? (value ? dayjs(value).format(SHOWN) : "")}
      placeholder={SHOWN}
      error={!!(wrong ?? error)}
      helperText={wrong ?? error}
      onChange={(event) => {
        setText(event.target.value);
        const date = read(event.target.value);
        if (date) onChange(date);
      }}
      onFocus={(event) => event.target.select()}
      onBlur={() => setText((typed) => (typed !== null && read(typed) ? null : typed))}
      inputProps={{ autoComplete: "off", onKeyDown, ...(typing ? null : { tabIndex: -1, readOnly: true, "aria-hidden": true }) }}
      InputProps={{
        sx: { pr: 1 },
        endAdornment: (
          <InputAdornment position="end" sx={{ position: typing ? "relative" : "static", color: "text.secondary", "& svg": { fontSize: 18 } }}>
            <CalendarMonthOutlined />
            {calendar}
          </InputAdornment>
        ),
      }}
      sx={sx}
    />
  );
}
