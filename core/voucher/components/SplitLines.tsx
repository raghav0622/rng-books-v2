"use client";

import { Box, ButtonBase, IconButton, Stack, Typography } from "@/components/ui";
import { inColour } from "@/core/group/Block";
import { bookColour } from "@/core/group/colours";
import { useGroupColours } from "@/core/group/useColours";
import { figure, tokens } from "@/core/theme/theme";
import { Add, CallSplit, Close, Remove } from "@mui/icons-material";
import { Button, SxProps } from "@mui/material";
import { ReactNode } from "react";
import { isSum } from "../keyboardEntry";
import { showSum } from "../sumText";
import { SumInput } from "./SumInput";
import type { useSplitLines } from "./useSplitLines";

type Lines = ReturnType<typeof useSplitLines>;
export type SplitLine = NonNullable<Lines["lines"]>[number];

/** Beside the linked book: the payment is for more than one. */
export function SplitButton({ onSplit, sx }: { onSplit: () => void; sx?: SxProps }) {
  return (
    <Button
      variant="outlined"
      color="inherit"
      startIcon={<CallSplit sx={{ transform: "rotate(90deg)" }} />}
      onClick={onSplit}
      sx={{ flexShrink: 0, ...sx }}
    >
      Split
    </Button>
  );
}

/**
 * The books of one payment, such as an EMI: principal, and the rest as interest.
 * The line whose amount is not typed shows in grey what is left for it.
 */
export function SplitLines({
  form,
  picker,
  problem,
  keypad,
  told,
}: {
  form: Pick<Lines, "lines" | "left" | "setLine" | "addLine"> & { amount: number | null; removeLine: (key: string) => void };
  picker: (line: SplitLine) => ReactNode;
  problem: string | null;
  /** The form has keys of its own: the phone's keyboard stays away. */
  keypad?: boolean;
  /** What is left to share out is said elsewhere. */
  told?: boolean;
}) {
  const colours = useGroupColours();
  const { lines, left, amount } = form;
  if (!lines) return null;
  const withRate = lines.some((item) => item.rate !== null);
  return (
    <Stack role="group" aria-label="The books of this payment" data-split-lines gap="4px">
      {lines.map((item, i) => {
        const takenOff = item.less || (item.amount ?? 0) < 0;
        return (
          <Stack
            key={item.key}
            direction="row"
            alignItems="center"
            style={inColour(bookColour(item.book, colours))}
            sx={{ minHeight: 48, pl: "4px", borderRadius: "14px", bgcolor: "var(--c)", color: "var(--on)", transition: "background-color .3s" }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>{picker(item)}</Box>
            <Stack direction="row" alignItems="center" sx={{ width: { xs: 118, sm: 150 }, height: 38, flexShrink: 0, px: 1.25, borderRadius: "10px", bgcolor: "#fff", "&:focus-within": { boxShadow: `inset 0 0 0 2px ${tokens.ink}` } }}>
              {takenOff ? <Typography component="span" aria-label="Taken off" sx={{ mr: 0.5, fontWeight: 700, color: "text.secondary" }}>−</Typography> : null}
              <Box
                component={SumInput}
                data-keypad
                inputMode={keypad ? "none" : "decimal"}
                enterKeyHint="next"
                aria-label={item.book ? `Amount for ${item.book.name}` : `Amount of line ${i + 1}`}
                value={item.amountText}
                onValue={(amountText: string) => form.setLine(item.key, { amountText })}
                onBlur={() => item.amount !== null && isSum(item.amountText) && form.setLine(item.key, { amountText: String(Math.abs(item.amount)) })}
                placeholder={withRate ? "the rest" : item.amount !== null && !item.amountText ? showSum(String(Math.abs(item.amount))) : "Amount"}
                sx={{ flex: 1, width: "100%", minWidth: 0, p: 0, border: 0, outline: "0 !important", bgcolor: "transparent", color: "inherit", font: "inherit", ...figure, fontSize: 16.5, textAlign: "right", "&::placeholder": { color: tokens.muted, opacity: 1, ...(item.amount === null ? { fontWeight: 500, fontSize: 15 } : null) } }}
              />
            </Stack>
            <IconButton aria-label={item.book ? `Take out ${item.book.name}` : `Remove line ${i + 1}`} onClick={() => form.removeLine(item.key)} sx={{ width: 38, height: 44, color: "text.secondary" }}>
              <Close sx={{ fontSize: 18 }} />
            </IconButton>
          </Stack>
        );
      })}
      <Stack direction="row" alignItems="center" flexWrap="wrap" gap="5px" sx={{ pt: "2px" }}>
        <Button size="small" variant="outlined" startIcon={<Add />} onClick={() => form.addLine()}>Add a book</Button>
        <Button size="small" variant="outlined" startIcon={<Remove />} onClick={() => form.addLine(true)}>Less TDS, discount</Button>
        {told ? null : (
          <Typography role="status" sx={{ ml: "auto", px: 1, fontSize: 13, fontWeight: 600, color: left ? "error.main" : "text.secondary" }}>
            {left ?? (amount && lines.every((item) => item.amount) ? "Adds up" : "")}
          </Typography>
        )}
      </Stack>
      {problem && problem !== left ? <Typography sx={{ px: 0.5, fontSize: 13.5, fontWeight: 600, color: "error.main" }}>{problem}</Typography> : null}
    </Stack>
  );
}

/** The book of a line on a phone: a press opens the list of books. */
export function LineBook({ line, onOpen }: { line: SplitLine; onOpen: () => void }) {
  return (
    <ButtonBase onClick={onOpen} sx={{ width: "100%", minHeight: 48, px: 1, justifyContent: "flex-start", textAlign: "left", borderRadius: "11px" }}>
      <Typography sx={{ fontSize: 15.5, fontWeight: line.book ? 600 : 500, lineHeight: 1.2, color: line.book ? "inherit" : "text.secondary" }}>
        {line.book?.name ?? (line.less ? "Pick what is taken off" : "Pick a book")}
      </Typography>
    </ButtonBase>
  );
}
