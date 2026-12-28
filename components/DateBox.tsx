"use client";

import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { parseSmartDate } from "@/core/voucher/keyboardEntry";
import { CalendarMonthOutlined } from "@mui/icons-material";
import { InputAdornment, SxProps, TextField, Theme } from "@mui/material";
import dayjs from "dayjs";
import { useState } from "react";

const SHOWN = "DD-MM-YY";
const inYear = (date: Date) => {
  const from = dayjs(date).subtract(3, "month").startOf("year").month(3);
  return { fyStart: from.toDate(), fyEnd: from.add(1, "year").subtract(1, "day").toDate() };
};

/**
 * A date to type the short way ("5", "5/4", "t") or to pick; a tap anywhere on
 * it opens the phone's own calendar.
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
  const typing = useHasKeyboard();
  const [text, setText] = useState<string | null>(null);
  const read = (words: string) => parseSmartDate(words, { ...inYear(value ?? new Date()), base: value ?? undefined });
  const wrong = text !== null && !read(text) ? "Not a date" : null;
  const day = (date?: Date | null) => (date ? dayjs(date).format("YYYY-MM-DD") : undefined);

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
      inputProps={{ autoComplete: "off", ...(typing ? null : { tabIndex: -1, readOnly: true, "aria-hidden": true }) }}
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
