"use client";

import { Box, ButtonBase, IconButton, Stack, Typography } from "@/components/ui";
import { tokens } from "@/core/theme/theme";
import { currency } from "@/schema-utils";
import { Add, CallSplit, Close, Remove } from "@mui/icons-material";
import { Button, InputBase, SxProps } from "@mui/material";
import { ReactNode } from "react";
import { isSum } from "../keyboardEntry";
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
}: {
  form: Pick<Lines, "lines" | "left" | "setLine" | "addLine"> & { amount: number | null; removeLine: (key: string) => void };
  picker: (line: SplitLine) => ReactNode;
  problem: string | null;
}) {
  const { lines, left, amount } = form;
  if (!lines) return null;
  const withRate = lines.some((item) => item.rate !== null);
  const line = { px: 0.75, minHeight: 50, borderTop: `1px solid ${tokens.line}` } as const;
  return (
    <Box role="group" aria-label="The books of this payment" data-split-lines>
      {lines.map((item, i) => {
        const takenOff = item.less || (item.amount ?? 0) < 0;
        return (
          <Stack key={item.key} direction="row" alignItems="center" sx={{ ...line, ...(i ? null : { borderTop: 0 }) }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>{picker(item)}</Box>
            <Stack direction="row" alignItems="center" sx={{ width: { xs: 118, sm: 150 }, flexShrink: 0, px: 1, border: `1px solid ${tokens.edge}`, borderRadius: "8px", bgcolor: "#fff", "&:focus-within": { borderColor: tokens.brass } }}>
              {takenOff ? <Typography component="span" aria-label="Taken off" sx={{ mr: 0.5, fontWeight: 700, color: "text.secondary" }}>−</Typography> : null}
              <InputBase
                value={item.amountText}
                onChange={(event) => form.setLine(item.key, { amountText: event.target.value })}
                onBlur={() => item.amount !== null && isSum(item.amountText) && form.setLine(item.key, { amountText: String(Math.abs(item.amount)) })}
                placeholder={withRate ? "the rest" : item.amount !== null && !item.amountText ? currency(Math.abs(item.amount)).replace("₹", "").trim() : "Amount"}
                inputProps={{ inputMode: "decimal", enterKeyHint: "next", autoComplete: "off", "aria-label": item.book ? `Amount for ${item.book.name}` : `Amount of line ${i + 1}` }}
                sx={{ flex: 1, "& input": { py: 0.9, textAlign: "right", fontWeight: 600, "&::placeholder": { fontWeight: item.amount === null ? 400 : 600, opacity: 0.62 } } }}
              />
            </Stack>
            <IconButton aria-label={item.book ? `Take out ${item.book.name}` : `Remove line ${i + 1}`} onClick={() => form.removeLine(item.key)} sx={{ width: 38, height: 44, color: "text.secondary" }}>
              <Close sx={{ fontSize: 18 }} />
            </IconButton>
          </Stack>
        );
      })}
      <Stack direction="row" alignItems="center" flexWrap="wrap" sx={{ ...line, minHeight: 46, columnGap: 0.5 }}>
        <Button size="small" startIcon={<Add />} onClick={() => form.addLine()}>Add a book</Button>
        <Button size="small" color="inherit" startIcon={<Remove />} onClick={() => form.addLine(true)}>Less TDS, discount</Button>
        <Typography role="status" sx={{ ml: "auto", px: 1, py: 0.5, fontSize: 13, fontWeight: 600, color: left ? "error.main" : "text.secondary" }}>
          {left ?? (amount && lines.every((item) => item.amount) ? "Adds up" : "")}
        </Typography>
      </Stack>
      {problem && problem !== left ? <Typography sx={{ px: 1.75, pb: 1, fontSize: 13, color: "error.main" }}>{problem}</Typography> : null}
    </Box>
  );
}

/** The book of a line on a phone: a press opens the list of books. */
export function LineBook({ line, onOpen }: { line: SplitLine; onOpen: () => void }) {
  return (
    <ButtonBase onClick={onOpen} sx={{ width: "100%", minHeight: 48, px: 1, justifyContent: "flex-start", textAlign: "left", borderRadius: "8px" }}>
      <Typography sx={{ fontSize: 15.5, fontWeight: line.book ? 600 : 400, lineHeight: 1.2, color: line.book ? "text.primary" : "text.secondary" }}>
        {line.book?.name ?? (line.less ? "Pick what is taken off" : "Pick a book")}
      </Typography>
    </ButtonBase>
  );
}
