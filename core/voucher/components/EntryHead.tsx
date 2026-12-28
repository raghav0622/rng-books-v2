"use client";

import { Box, ButtonBase, CloseButton, Typography } from "@/components/ui";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { tokens, typeBox } from "@/core/theme/theme";
import { ChevronLeft, ChevronRight } from "@mui/icons-material";
import { DialogTitle } from "@mui/material";
import dayjs from "dayjs";
import type { ReactNode, Ref } from "react";
import type { EntryForm } from "./useEntryForm";

export type EntryHeadProps = { title: string; /** Whose books these are, where no page behind it says so. */ note?: string; onClose: () => void };

/** The title of the form. What was typed is asked for by the form itself when a pull closes it. */
export function EntryHead({ title, note, onClose, children }: EntryHeadProps & { children?: ReactNode }) {
  const hasKeyboard = useHasKeyboard();
  return (
    <DialogTitle component="div" data-pull-closes sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: { xs: 56, sm: 74 }, py: { xs: 0, sm: 0 }, pt: { xs: "14px" }, pr: { sm: "60px" } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box component="h2" sx={{ m: 0, font: "inherit", fontStretch: "inherit" }}>{title}</Box>
        {note ? <Typography noWrap sx={{ fontSize: 13, color: "text.secondary" }}>{note}</Typography> : null}
      </Box>
      {children}
      <CloseButton tip={hasKeyboard ? "Close (Esc)" : ""} onClick={onClose} sx={{ top: { xs: 13, sm: 20 } }} />
    </DialogTitle>
  );
}

/** "Today" over "27 Dec 2026", or "Thursday" over the day. */
function dayName(date: Date) {
  const day = dayjs(date);
  const away = dayjs().startOf("day").diff(day.startOf("day"), "day");
  return { near: away === 0 ? "Today" : away === 1 ? "Yesterday" : day.format("dddd"), full: day.format("D MMM YYYY") };
}

const small = { fontSize: 12.5, lineHeight: 1.2, color: "text.secondary" } as const;

/** The day of the entry, with the day before and after it at its sides. It is typed, or picked in the calendar of the phone. */
export function EntryDate({ form, inputRef, typed }: { form: EntryForm; inputRef?: Ref<HTMLInputElement>; typed?: boolean }) {
  const { date, dateText, fyStart, fyEnd } = form;
  const wrong = form.problem("date");
  const step = (days: number, label: string, icon: ReactNode) => (
    <ButtonBase aria-label={label} tabIndex={typed ? -1 : undefined} onClick={() => form.shiftDate(days)} sx={{ width: 36, borderRadius: "14px", color: "text.secondary", "&:hover": { color: "text.primary" } }}>
      {icon}
    </ButtonBase>
  );
  const { near, full } = date ? dayName(date) : { near: dateText, full: "" };
  const words = { fontSize: 15.5, fontWeight: 650, lineHeight: 1.2 } as const;
  return (
    <Box sx={{ ...typeBox, borderRadius: "14px", display: "flex", flexShrink: 0, height: 46, fontStretch: "100%", letterSpacing: 0, ...(wrong ? { boxShadow: "inset 0 0 0 1.5px", color: "error.main" } : null) }}>
      {step(-1, "Day before", <ChevronLeft sx={{ fontSize: 21 }} />)}
      <Box sx={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", minWidth: 84 }}>
        {typed ? (
          <>
            <Box
              component="input"
              ref={inputRef}
              value={dateText}
              aria-label="Date"
              aria-describedby="entry-date-help"
              autoComplete="off"
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => form.setDateText(event.target.value)}
              onFocus={(event: React.FocusEvent<HTMLInputElement>) => event.target.select()}
              onBlur={() => date && form.setDate(date)}
              onKeyDown={(event: React.KeyboardEvent) => {
                // + and − move a day once the date is complete; while typing, − is a separator.
                const complete = /^\d{2}-\d{2}-\d{2}$/.test(dateText) || /^[ty]$/i.test(dateText);
                const by = event.key === "ArrowUp" || (complete && (event.key === "+" || event.key === "=")) ? 1 : event.key === "ArrowDown" || (complete && event.key === "-") ? -1 : 0;
                if (!by) return;
                event.preventDefault();
                form.shiftDate(by);
              }}
              sx={{ width: 92, p: 0, border: 0, outline: "0 !important", bgcolor: "transparent", color: "inherit", font: "inherit", ...words, textAlign: "center" }}
            />
            <Typography id="entry-date-help" component="span" noWrap sx={{ ...small, ...(wrong ? { color: "error.main" } : null) }}>
              {date ? wrong ?? dayjs(date).format("ddd, D MMM") : "5, 5/4 or t"}
            </Typography>
          </>
        ) : (
          <>
            <Typography component="span" noWrap sx={words}>{near}</Typography>
            <Typography component="span" noWrap sx={{ ...small, ...(wrong ? { color: "error.main" } : null) }}>{wrong ?? full}</Typography>
            {/* The phone's own calendar opens on a tap anywhere on the date. */}
            <input
              ref={inputRef}
              type="date"
              aria-label="Date"
              value={date ? dayjs(date).format("YYYY-MM-DD") : ""}
              min={dayjs(fyStart).format("YYYY-MM-DD")}
              max={dayjs(fyEnd).format("YYYY-MM-DD")}
              onChange={(event) => event.target.value && form.setDate(dayjs(event.target.value).toDate())}
              onClick={(event) => {
                try {
                  event.currentTarget.showPicker();
                } catch {
                  // Opens by itself where it cannot be asked to.
                }
              }}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, border: 0, cursor: "pointer" }}
            />
          </>
        )}
      </Box>
      {step(1, "Day after", <ChevronRight sx={{ fontSize: 21 }} />)}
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
