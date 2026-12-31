"use client";

import { Box, ButtonBase, Kbd, Typography } from "@/components/ui";
import { useHasKeyboard, useHasMouse } from "@/core/keyboard/hasKeyboard";
import { tokens, typeBox } from "@/core/theme/theme";
import { isWithinDays } from "@/schema-utils";
import { CalendarMonthOutlined, ChevronLeft, ChevronRight } from "@mui/icons-material";
import dayjs from "dayjs";
import { type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref, type RefObject, forwardRef, useLayoutEffect, useRef, useState } from "react";
import { daysFromKey, parseSmartDate } from "../keyboardEntry";
import type { EntryForm } from "./useEntryForm";

/** "Today" and the days beside it; every other day has no such name. */
function nearName(date: Date) {
  const away = dayjs(date).startOf("day").diff(dayjs().startOf("day"), "day");
  return away === 0 ? "Today" : away === -1 ? "Yesterday" : away === 1 ? "Tomorrow" : null;
}

const openCalendar = (input: HTMLInputElement | null) => {
  try {
    input?.showPicker();
  } catch {
    // Opens by itself where it cannot be asked to.
  }
};

/** What a date needs of the form it is in. */
export type DateForm = Pick<EntryForm, "date" | "dateText" | "fyStart" | "fyEnd" | "setDate" | "shiftDate" | "problem">;

type CalendarProps = { form: DateForm; onPicked?: () => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "form">;

/** Lies unseen over what it stands in: a press on that opens the calendar of the phone or the browser. */
const Calendar = forwardRef<HTMLInputElement, CalendarProps>(function Calendar({ form, onPicked, ...input }, ref) {
  const day = (date: Date) => dayjs(date).format("YYYY-MM-DD");
  return (
    <input
      aria-label="Date"
      {...input}
      ref={ref}
      type="date"
      value={form.date ? day(form.date) : ""}
      min={day(form.fyStart)}
      max={day(form.fyEnd)}
      onChange={(event) => {
        if (!event.target.value) return;
        form.setDate(dayjs(event.target.value).toDate());
        onPicked?.();
      }}
      onClick={(event) => openCalendar(event.currentTarget)}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, border: 0, cursor: "pointer" }}
    />
  );
});

const wrongBox = { boxShadow: "inset 0 0 0 1.5px", color: "error.main" } as const;

/** A day earlier or later. */
const Step = ({ days, form, onStep, width = 36 }: { days: 1 | -1; form: DateForm; onStep?: () => void; width?: number }) => (
  <ButtonBase
    aria-label={days > 0 ? "Day after" : "Day before"}
    tabIndex={onStep ? -1 : undefined}
    onClick={() => (form.shiftDate(days), onStep?.())}
    sx={{ width, flexShrink: 0, borderRadius: "14px", color: "text.secondary", "&:hover": { color: "text.primary" } }}
  >
    {days > 0 ? <ChevronRight sx={{ fontSize: 21 }} /> : <ChevronLeft sx={{ fontSize: 21 }} />}
  </ButtonBase>
);

/** The day of the entry on a phone, "Today" over "27 Dec 2026", with the day before and after it at its sides. */
export function EntryDate({ form, inputRef }: { form: DateForm; inputRef?: Ref<HTMLInputElement> }) {
  const { date, dateText } = form;
  const wrong = form.problem("date");
  const [near, full] = date ? [nearName(date) ?? dayjs(date).format("dddd"), dayjs(date).format("D MMM YYYY")] : [dateText, ""];
  return (
    <Box sx={{ ...typeBox, borderRadius: "14px", display: "flex", flexShrink: 0, height: 46, ...(wrong ? wrongBox : null) }}>
      <Step days={-1} form={form} />
      <Box sx={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", minWidth: 84 }}>
        <Typography component="span" noWrap sx={{ fontSize: 15.5, fontWeight: 650, lineHeight: 1.2 }}>{near}</Typography>
        <Typography component="span" noWrap sx={{ fontSize: 12.5, lineHeight: 1.2, color: wrong ? "error.main" : "text.secondary" }}>{wrong ?? full}</Typography>
        <Calendar
          form={form}
          ref={inputRef}
          onKeyDown={(event) => {
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            const days = daysFromKey(event.key, true);
            // Nor a figure: unseen, it could go to the month as well as to the day.
            if (days || /^\w$/.test(event.key)) event.preventDefault();
            if (days) form.shiftDate(days);
          }}
        />
      </Box>
      <Step days={1} form={form} />
    </Box>
  );
}

const SHOWN = "ddd, D MMM YYYY";
const words = { fontSize: 16.5, fontWeight: 600, letterSpacing: 0 } as const;

/**
 * The day of the entry on a wide screen. It is typed the short way ("5", "5/4",
 * "t"), moved with the arrow keys or picked in the calendar; each time all of it
 * is marked again, so that the next key starts anew. Without a mouse and keys a
 * press anywhere on it opens the calendar.
 */
export function DateRow({ form, inputRef, onLeave }: { form: EntryForm; inputRef: RefObject<HTMLInputElement>; onLeave?: () => void }) {
  const { date, dateText, fyStart, fyEnd } = form;
  const types = useHasMouse();
  const hasKeyboard = useHasKeyboard();
  const calendar = useRef<HTMLInputElement>(null);
  /** What is being typed, and the day it began at: "7" is the 7th of that month. */
  const [typing, setTyping] = useState<{ text: string; from?: Date } | null>(null);
  const [inside, setInside] = useState(false);
  /** Left, or gone on with Enter, although it is no date. */
  const [refused, setRefused] = useState(false);
  /** Goes up each time the date is set anew, also when it is the same one: on the last day of the year. */
  const [turn, setTurn] = useState(0);
  const finger = useRef(false);

  useLayoutEffect(() => {
    if (!turn) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [turn, inputRef]);
  const again = () => {
    setTurn((now) => now + 1);
    setTyping(null);
    setRefused(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && !date) return setRefused(true);
    if (event.ctrlKey || event.metaKey) return;
    if (event.altKey) {
      if (event.key !== "ArrowDown") return;
      event.preventDefault();
      return openCalendar(calendar.current);
    }
    if (event.shiftKey && event.key.startsWith("Arrow")) return;
    const { selectionStart, selectionEnd, value } = event.currentTarget;
    const days = daysFromKey(event.key, selectionStart === 0 && selectionEnd === value.length);
    if (!days) return;
    event.preventDefault();
    form.shiftDate(days);
    again();
  };

  const near = date && nearName(date);
  const outside = date && !isWithinDays(date, fyStart, fyEnd) ? `Outside FY ${form.fy.name}` : null;
  const wrong = outside ?? (date ? null : refused ? "Not a date. Try 5, 5/4 or T" : form.problem("date"));
  const caption = wrong ?? (typing && date ? `= ${dayjs(date).format(SHOWN)}` : near);
  const text = typing?.text ?? (date ? dayjs(date).format(SHOWN) : dateText);
  return (
    <Box
      data-date-row
      sx={{ ...typeBox, borderRadius: "14px", position: "relative", display: "flex", alignItems: "stretch", height: 46, ...(wrong ? { boxShadow: wrongBox.boxShadow, color: "error.main", "&:focus-within": { ...typeBox["&:focus-within"], ...wrongBox } } : null) }}
    >
      <Box sx={{ position: "relative", flexShrink: 0, width: 40, display: "grid", placeItems: "center", pl: "4px", color: "text.secondary" }}>
        <CalendarMonthOutlined sx={{ fontSize: 19 }} />
        {types ? <Calendar ref={calendar} form={form} tabIndex={-1} aria-label="Date, calendar" onPicked={again} /> : null}
      </Box>
      {types ? (
        <Box
          component="input"
          ref={inputRef}
          value={text}
          aria-label="Date"
          aria-describedby="entry-date-line"
          aria-invalid={!!wrong}
          autoComplete="off"
          // The keys of a phone or a tablet stay away: a finger picks in the calendar.
          inputMode="none"
          onPointerDown={(event: React.PointerEvent) => (finger.current = event.pointerType !== "mouse")}
          onClick={() => finger.current && openCalendar(calendar.current)}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
            const now = { text: event.target.value, from: typing ? typing.from : (date ?? undefined) };
            const read = parseSmartDate(now.text, { fyStart, fyEnd, base: now.from });
            setTyping(now);
            setRefused(false);
            if (read) form.setDate(read);
            else form.setDateText(now.text);
          }}
          onFocus={(event: React.FocusEvent<HTMLInputElement>) => (setInside(true), event.target.select())}
          onBlur={() => {
            setInside(false);
            if (date) setTyping(null);
            else setRefused(true);
            onLeave?.();
          }}
          onKeyDown={onKeyDown}
          sx={{ flex: "1 1 0", minWidth: 0, p: 0, border: 0, outline: "0 !important", bgcolor: "transparent", color: "inherit", font: "inherit", ...words }}
        />
      ) : (
        <Box sx={{ flex: "1 1 0", minWidth: 0, display: "flex", alignItems: "center", whiteSpace: "nowrap", ...words }}>{text}</Box>
      )}
      <Typography id="entry-date-line" component="span" role={wrong ? "alert" : undefined} sx={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 0.75, px: 0.75, fontSize: 13.5, whiteSpace: "nowrap", color: wrong ? "error.main" : typing ? "text.primary" : "text.secondary" }}>
        {caption}
        {!hasKeyboard || wrong || typing ? null : inside ? <Box component="span" sx={{ pl: near ? 0.75 : 0, color: tokens.muted }}>↑ ↓ or type 5, 5/4, T</Box> : <Kbd>F2</Kbd>}
      </Typography>
      {types ? null : <Calendar form={form} ref={inputRef} />}
      <Box sx={{ position: "relative", display: "flex" }}>
        <Step days={-1} form={form} width={40} onStep={types ? again : undefined} />
        <Step days={1} form={form} width={40} onStep={types ? again : undefined} />
      </Box>
    </Box>
  );
}

/** A box for words, of the height of the date beside it. */
export const wordBox = {
  ...typeBox,
  borderRadius: "14px",
  height: 46,
  px: 1.75,
  fontSize: 16,
  "& input::placeholder": { color: tokens.muted, opacity: 1 },
} as const;
