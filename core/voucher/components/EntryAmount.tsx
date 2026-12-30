"use client";

import { Box, Typography } from "@/components/ui";
import { tokens } from "@/core/theme/theme";
import { currency } from "@/schema-utils";
import type { InputHTMLAttributes, KeyboardEvent, ReactNode, Ref } from "react";
import { inWords } from "../../utils/amountInWords";
import { isSum, typeFromAmountKey } from "../keyboardEntry";
import { showSum } from "../sumText";
import { SumInput } from "./SumInput";
import type { EntryForm } from "./useEntryForm";

/** How wide this is in the narrow figures below, in parts of their size. */
const wide = (shown: string) => shown.split("").reduce((sum, letter) => sum + (letter === "," || letter === "." ? 0.22 : 0.49), 0.45);
/** "Two Lakh Fifty Thousand": a zero too many is heard at once. */
const spoken = (amount: number) => inWords(amount).replace(/^Rupees | Only$/g, "");

/**
 * The amount, large and in the middle. Below it, in a line that is always
 * there: what a sum comes to, the amount in words, or what was saved last.
 * CR and DR are set from here too, as the hands are on the keys already.
 */
export function EntryAmount({
  form,
  inputRef,
  hint,
  end,
  onKeyDown,
  ...input
}: {
  form: EntryForm;
  inputRef: Ref<HTMLInputElement>;
  /** Said as long as nothing is typed. */
  hint?: ReactNode;
  /** Stands at its right edge. */
  end?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "form">) {
  const { amount, amountText, saved } = form;
  const wrong = form.problem("amount");
  const shown = showSum(amountText);
  // The parts of a payment add up to it: that is what it stands for until it is typed.
  const empty = amount && !amountText ? showSum(String(amount)) : "0";
  const line = wrong
    ? { text: wrong, color: "error.main" }
    : amount && isSum(amountText)
      ? { text: `= ${currency(amount).trim()}`, color: "text.primary" }
      : amount
        ? { text: spoken(amount), color: "text.secondary" }
        : !amountText && saved
          ? { text: `Saved ${saved.text}${saved.count > 1 ? `. ${saved.count} so far` : ""}`, color: "success.main" }
          : { text: hint, color: "text.secondary" };
  return (
    <Box sx={{ position: "relative", containerType: "inline-size" }}>
      <Box
        component="label"
        style={{ "--wide": wide(shown || empty) } as React.CSSProperties}
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: 62,
          mx: "44px",
          fontSize: "min(58px, calc((100cqw - 96px) / var(--wide)))",
          fontWeight: 750,
          fontStretch: "80%",
          lineHeight: 1,
          letterSpacing: "-0.02em",
          cursor: "text",
        }}
      >
        <Box component="span" aria-hidden sx={{ mr: "4px", fontSize: ".54em", color: tokens.faint }}>₹</Box>
        {/* As wide as what is in it, so that both stand in the middle. */}
        <Box component="span" sx={{ display: "inline-grid", minWidth: 0, "& > *": { gridArea: "1 / 1" } }}>
          <Box component="span" aria-hidden sx={{ visibility: "hidden", whiteSpace: "pre", pr: "3px" }}>{shown || empty}</Box>
          <Box
            component={SumInput}
            ref={inputRef}
            size={1}
            aria-label="Amount"
            aria-invalid={!!wrong}
            aria-describedby="entry-amount-line"
            placeholder={empty}
            {...input}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
              const type = typeFromAmountKey(event, form.type, event.currentTarget.selectionStart === 0);
              if (!type) return onKeyDown?.(event);
              event.preventDefault();
              form.setType(type);
            }}
            value={amountText}
            onValue={form.setAmountText}
            sx={{ width: "100%", minWidth: 0, p: 0, border: 0, outline: "0 !important", bgcolor: "transparent", color: wrong ? "error.main" : "inherit", font: "inherit", fontSize: "inherit !important", fontStretch: "inherit", letterSpacing: "inherit", caretColor: tokens.amber, "&::placeholder": { color: tokens.faint, opacity: 1 } }}
          />
        </Box>
      </Box>
      <Typography
        id="entry-amount-line"
        component="div"
        role={line.color === "success.main" ? "status" : undefined}
        noWrap
        sx={{ height: 20, fontSize: 13.5, fontWeight: 500, lineHeight: "20px", textAlign: "center", color: line.color }}
      >
        {line.text}
      </Typography>
      {end ? <Box sx={{ position: "absolute", top: 9, right: 0 }}>{end}</Box> : null}
    </Box>
  );
}
