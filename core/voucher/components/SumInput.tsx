"use client";

import { useForkRef } from "@mui/material";
import { type InputHTMLAttributes, forwardRef, useLayoutEffect, useReducer, useRef } from "react";
import { caretIn, readSum, showSum } from "../sumText";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: string; onValue: (text: string) => void };

/** A box for a sum of money. It shows the commas while one types, and the cursor stays behind the digit it was behind. */
export const SumInput = forwardRef<HTMLInputElement, Props>(function SumInput({ value, onValue, ...input }, ref) {
  const box = useRef<HTMLInputElement>(null);
  /** Characters before the cursor, not counting commas; null when nobody typed since. */
  const before = useRef<number | null>(null);
  const [, again] = useReducer((count: number) => count + 1, 0);
  const shown = showSum(value);
  useLayoutEffect(() => {
    if (before.current === null || !box.current) return;
    const at = caretIn(shown, before.current);
    before.current = null;
    if (document.activeElement === box.current) box.current.setSelectionRange(at, at);
  });
  return (
    <input
      autoComplete="off"
      {...input}
      ref={useForkRef(box, ref)}
      value={shown}
      onChange={({ target }) => {
        before.current = readSum(target.value.slice(0, target.selectionStart ?? target.value.length)).length;
        onValue(readSum(target.value));
        // Also when only a comma was taken out, which comes back.
        again();
      }}
    />
  );
});
