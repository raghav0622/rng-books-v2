"use client";

import { Box, ButtonBase, IconButton, Stack, Tip, Typography } from "@/components/ui";
import { useKeyboard } from "@/core/keyboard/keyboardContext";
import { ruledOff, tokens, typeBox } from "@/core/theme/theme";
import { remember, remembered } from "@/core/utils/remembered";
import type { EntryPrefill } from "@/core/voucher/components/useEntryForm";
import { evaluateAmount, isSum } from "@/core/voucher/keyboardEntry";
import { Add, ContentCopyRounded } from "@mui/icons-material";
import { Button, DialogActions, DialogContent, InputAdornment, InputBase, type SxProps, TextField, type Theme } from "@mui/material";
import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { plain } from "./sums";

/** What a calculator has worked out. */
export type Answer = {
  amount: number;
  /** Said on its small card: "₹1,180.00". */
  value: string;
  /** The working, to copy and send. */
  text: string;
  /** What the new entry starts with; without it there is nothing to enter. */
  entry?: { bookId?: string | null; prefill: EntryPrefill } | null;
};

export type Place = {
  id: string;
  name: string;
  icon: ReactNode;
  copy: (text: string, what: string) => void;
  /** In a window of its own, not on the page of all calculators. */
  window?: { onClose: () => void; /** Asked for by a form: the answer goes there. */ onUse?: (answer: Answer) => void };
};
export const PlaceContext = createContext<Place | null>(null);
export const usePlace = () => useContext(PlaceContext)!;

const KEY = "rng-books:calc-";
const LAST = "rng-books:calc-answers";
export const lastAnswers = () => remembered<Record<string, string>>(LAST) ?? {};

/** What was typed stays on this device: the calculator opens with the last rate and amount. */
export function useKept<T extends object>(id: string, start: T) {
  const [kept, setKept] = useState<T>(() => ({ ...start, ...remembered<Partial<T>>(KEY + id) }));
  useEffect(() => remember(KEY + id, kept), [id, kept]);
  return [kept, (next: Partial<T>) => setKept((now) => ({ ...now, ...next }))] as const;
}

export const rupees = (value: number) => `₹${plain(value)}`;
const short = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
/** "1,00,000": a zero too many shows at once. */
export const commas = (value: number) => short.format(value);
export const read = (text: string) => Math.max(0, evaluateAmount(text) ?? 0);

/** A calculator's boxes and its answer: a card on the page, or what is in the window. */
export function Work({ answer, children }: { answer: Answer | null; children: ReactNode }) {
  const { id, name, icon, copy, window: inWindow } = usePlace();
  const keyboard = useKeyboard();
  const value = answer?.value;
  useEffect(() => {
    if (value) remember(LAST, { ...lastAnswers(), [id]: value });
  }, [id, value]);

  const entry = keyboard?.canAddEntry ? answer?.entry : null;
  const post = () => {
    inWindow?.onClose();
    if (entry) keyboard?.openEntry(entry);
  };

  if (inWindow) {
    const { onUse } = inWindow;
    return (
      <>
        <DialogContent data-empty={answer ? undefined : ""} sx={{ pt: "6px !important" }}>{children}</DialogContent>
        <DialogActions sx={{ borderTop: 1, borderColor: "divider" }}>
          <Button color="inherit" startIcon={<ContentCopyRounded />} disabled={!answer} onClick={() => answer && copy(answer.text, name)}>
            Copy
          </Button>
          {onUse ? (
            <Button variant="contained" disabled={!answer?.amount} onClick={() => answer && onUse(answer)}>
              Use {answer?.amount ? rupees(answer.amount) : "it"}
            </Button>
          ) : answer?.entry === undefined || !keyboard?.canAddEntry ? null : (
            <Button variant="contained" startIcon={<Add />} disabled={!entry} onClick={post}>
              New entry
            </Button>
          )}
        </DialogActions>
      </>
    );
  }
  return (
    <Box component="section" aria-label={name} data-calculator={id} sx={{ border: 1, borderColor: "divider", borderRadius: "10px", bgcolor: "background.paper", boxShadow: tokens.shadowSm }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ height: 42, pl: 1.5, pr: 0.75, "& > svg": { fontSize: 19, color: tokens.brass } }}>
        {icon}
        <Typography component="h2" noWrap sx={{ flex: 1, fontSize: 14.5, fontWeight: 700 }}>
          {name}
        </Typography>
        {answer ? (
          <>
            <Tip title="Copy">
              <IconButton size="small" aria-label={`Copy ${name}`} onClick={() => copy(answer.text, name)} sx={{ "& svg": { fontSize: 16 } }}>
                <ContentCopyRounded />
              </IconButton>
            </Tip>
            {entry ? (
              <Button size="small" startIcon={<Add />} onClick={post} aria-label={`New entry from ${name}`} sx={{ minHeight: 28, px: 1, "& .MuiButton-startIcon": { mr: 0.5 } }}>
                Entry
              </Button>
            ) : null}
          </>
        ) : null}
      </Stack>
      <Box data-empty={answer ? undefined : ""} sx={{ px: 1.5, pt: 0.75, pb: 1.5 }}>{children}</Box>
    </Box>
  );
}

/** Boxes side by side. */
export const Boxes = ({ columns = "repeat(2, minmax(0,1fr))", children, sx }: { columns?: string; children: ReactNode; sx?: SxProps<Theme> }) => (
  <Box sx={[{ display: "grid", gap: 1.25, gridTemplateColumns: columns, alignItems: "start" }, ...(Array.isArray(sx) ? sx : [sx])]}>{children}</Box>
);

/** An amount, a rate or a number of days. Sums are worked out, and commas put in, on leaving it. */
export function NumBox({ label, value, onChange, unit, money, help, first, sx }: { label: string; value: string; onChange: (text: string) => void; unit?: string; /** Rupees: "2,45,650.50". */ money?: boolean; help?: ReactNode; /** The one a window starts with. */ first?: boolean; sx?: SxProps<Theme> }) {
  const place = useContext(PlaceContext);
  const amount = evaluateAmount(value);
  const working = isSum(value);
  const shown = (value: number) => (money && !Number.isInteger(value) ? plain(value) : commas(value));
  return (
    <TextField
      size="small"
      label={label}
      value={value}
      autoFocus={first && !!place?.window}
      error={!!value.trim() && amount === null && !working}
      helperText={working && amount !== null ? `= ${shown(amount)}` : help}
      onChange={(event) => onChange(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={() => amount !== null && onChange(shown(amount))}
      inputProps={{ inputMode: "decimal", autoComplete: "off" }}
      InputProps={unit ? { endAdornment: <InputAdornment position="end" sx={{ ml: 0.5, "& p": { fontSize: 13 } }}>{unit}</InputAdornment> } : undefined}
      sx={sx}
    />
  );
}

/** One of a few, all in sight. */
export function Pick<T extends string | number>({ label, options, value, onChange, sx }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void; sx?: SxProps<Theme> }) {
  return (
    <Stack direction="row" role="radiogroup" aria-label={label} sx={[{ p: "2px", gap: "2px", border: `1px solid ${tokens.edge}`, borderRadius: "9px", bgcolor: "background.paper" }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {options.map(([key, text]) => {
        const on = key === value;
        return (
          <ButtonBase
            key={key}
            role="radio"
            aria-checked={on}
            onClick={() => onChange(key)}
            sx={{ flex: "1 1 auto", minHeight: { xs: 38, md: 30 }, px: 1, borderRadius: "6px", fontSize: { xs: 14, md: 12.5 }, fontWeight: 600, whiteSpace: "nowrap", color: on ? "text.primary" : "text.secondary", bgcolor: on ? tokens.wash : "transparent", transition: "background-color .15s", "&:hover": { bgcolor: on ? tokens.wash : tokens.hover }, "&:focus-visible": { outlineOffset: -2 } }}
          >
            {text}
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

/** The usual rates, one tap each, and a box for any other. */
export function Rates({ label, rates, value, onChange }: { label: string; rates: number[]; value: string; onChange: (text: string) => void }) {
  const usual = rates.some((rate) => String(rate) === value);
  return (
    <Stack direction="row" gap={0.5} role="group" aria-label={label}>
      {rates.map((rate) => {
        const on = String(rate) === value;
        return (
          <ButtonBase
            key={rate}
            aria-pressed={on}
            onClick={() => onChange(String(rate))}
            sx={{ flex: "1 1 0", minWidth: 40, height: { xs: 42, md: 34 }, borderRadius: "8px", border: `1px solid ${on ? tokens.umber : tokens.edge}`, fontSize: { xs: 15, md: 13 }, fontWeight: 600, bgcolor: on ? tokens.wash : "#fff", "&:hover": { borderColor: on ? tokens.umber : tokens.edgeStrong } }}
          >
            {rate}%
          </ButtonBase>
        );
      })}
      <Stack direction="row" alignItems="center" sx={{ ...typeBox, flex: "1.4 1 0", minWidth: 64, height: { xs: 42, md: 34 }, px: 1 }}>
        <InputBase
          value={usual ? "" : value}
          placeholder="Other"
          onChange={(event) => onChange(event.target.value.replace(/[^\d.]/g, ""))}
          inputProps={{ inputMode: "decimal", autoComplete: "off", "aria-label": `Another ${label}` }}
          sx={{ flex: 1, fontSize: { xs: 15, md: 13 }, fontWeight: 600, "& input": { p: 0 } }}
        />
        <Box component="span" sx={{ fontSize: 13, color: "text.secondary" }}>%</Box>
      </Stack>
    </Stack>
  );
}

export type Line = [label: ReactNode, value: ReactNode];

/** What came out, line by line, with the figure that was looked for ruled off below. */
export function Result({ lines = [], total, note }: { lines?: Line[]; total?: Line | null; note?: ReactNode }) {
  const row = { display: "flex", justifyContent: "space-between", gap: 1, fontVariantNumeric: "tabular-nums" } as const;
  return (
    // Nothing typed yet: the noughts stand back.
    <Box sx={{ mt: 1.25, pt: 0.75, borderTop: `1px solid ${tokens.line}`, "[data-empty] & > div": { opacity: 0.42 } }}>
      {lines.map(([label, value], i) => (
        <Box key={i} sx={{ ...row, py: 0.25, fontSize: { xs: 14.5, md: 13 } }}>
          <Box component="span" sx={{ color: "text.secondary" }}>{label}</Box>
          <Box component="span" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{value}</Box>
        </Box>
      ))}
      {total ? (
        <Box aria-live="polite" sx={{ ...row, alignItems: "baseline", pt: 0.5 }}>
          <Box component="span" sx={{ fontSize: { xs: 14.5, md: 13.5 }, fontWeight: 600 }}>{total[0]}</Box>
          <Box component="span" sx={{ ...ruledOff, fontSize: { xs: 22, md: 19 }, fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.2, whiteSpace: "nowrap" }}>{total[1]}</Box>
        </Box>
      ) : null}
      {note ? <Typography sx={{ mt: 0.75, fontSize: { xs: 13, md: 12 }, lineHeight: 1.4, color: "text.secondary" }}>{note}</Typography> : null}
    </Box>
  );
}

/** A small table that scrolls by itself when it is long: first column left, figures right. */
export function Table({ label, heads, rows, height }: { label: string; heads: string[]; rows: ReactNode[][]; height?: number }) {
  const cell = { px: 0.75, py: 0.45, textAlign: "right", whiteSpace: "nowrap", "&:first-of-type": { pl: 0, textAlign: "left" }, "&:last-of-type": { pr: 0 } } as const;
  return (
    <Box tabIndex={height ? 0 : undefined} sx={{ mt: 1, maxHeight: height, overflowY: height ? "auto" : undefined, overscrollBehavior: "contain", pr: height ? 0.5 : 0 }}>
      <Box component="table" aria-label={label} sx={{ width: "100%", borderCollapse: "collapse", fontSize: { xs: 13, md: 12.5 }, fontVariantNumeric: "tabular-nums" }}>
        <thead>
          <tr>
            {heads.map((head) => (
              <Box component="th" scope="col" key={head} sx={{ ...cell, position: "sticky", top: 0, bgcolor: "background.paper", fontWeight: 600, fontSize: 12, color: "text.secondary" }}>{head}</Box>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i}>
              {cells.map((value, j) => (
                <Box component="td" key={j} sx={{ ...cell, borderTop: `1px solid ${tokens.line}` }}>{value}</Box>
              ))}
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
}
