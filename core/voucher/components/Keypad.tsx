"use client";

import { Box, ButtonBase } from "@/components/ui";
import { tokens } from "@/core/theme/theme";
import { BackspaceOutlined } from "@mui/icons-material";
import { type ReactNode, type RefObject, useRef } from "react";
import { caretIn, pressKey, readSum, showSum } from "../sumText";

const KEYS = ["1", "2", "3", "back", "4", "5", "6", "+", "7", "8", "9", "-", ".", "0", "00", "*"];
const FACES: Record<string, ReactNode> = { back: <BackspaceOutlined sx={{ fontSize: 24 }} />, "-": "−", "*": "×" };
const NAMES: Record<string, string> = { back: "Delete the last figure", "+": "Plus", "-": "Minus", "*": "Times", ".": "Point" };
/** A finger that goes further than this pulls the drawer, it does not press a key. */
const STEADY = 12;
const HOLD = 480;

/** Writes into the box as if it was typed there. */
function write(box: HTMLInputElement, text: string, at: number) {
  const shown = showSum(text);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box, shown);
  const caret = caretIn(shown, at);
  box.focus({ preventScroll: true });
  box.setSelectionRange(caret, caret);
  box.dispatchEvent(new Event("input", { bubbles: true }));
}

/** The box for a sum that has the cursor, or else this one. */
const boxOf = (box: RefObject<HTMLInputElement>) => {
  const active = document.activeElement;
  return active instanceof HTMLInputElement && active.matches("[data-keypad]") ? active : box.current;
};

function press(box: HTMLInputElement | null, key: string) {
  if (!box) return;
  const end = box.value.length;
  const typing = document.activeElement === box;
  const place = (at: number | null) => readSum(box.value.slice(0, typing ? at ?? end : end)).length;
  const { text, at } = pressKey(readSum(box.value), [place(box.selectionStart), place(box.selectionEnd)], key);
  write(box, text, at);
}

/** Large keys for sums of money, in place of the phone's keyboard. */
export function Keypad({ box }: { /** Where they write as long as no other box for a sum has the cursor. */ box: RefObject<HTMLInputElement> }) {
  const fingers = useRef(new Map<number, { x: number; y: number; hold?: number }>());
  const pressed = useRef(0);
  const letGo = ({ pointerId }: { pointerId: number }) => {
    const from = fingers.current.get(pointerId);
    window.clearTimeout(from?.hold);
    fingers.current.delete(pointerId);
    return from;
  };
  /** Held down, it takes everything out. */
  const clearSoon = (pointerId: number) =>
    window.setTimeout(() => {
      fingers.current.delete(pointerId);
      const input = boxOf(box);
      if (input) write(input, "", 0);
    }, HOLD);
  return (
    <Box
      role="group"
      aria-label="Keypad"
      sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "5px", "--key": "48px", "@media (max-height: 740px)": { "--key": "44px" }, "@media (max-height: 640px)": { "--key": "40px" } }}
    >
      {KEYS.map((key) => {
        const digit = /[\d.]/.test(key);
        return (
          <ButtonBase
            key={key}
            tabIndex={-1}
            aria-label={NAMES[key] ?? key}
            // The cursor stays where it is.
            onMouseDown={(event) => event.preventDefault()}
            onPointerDown={(event) => {
              if (event.button) return;
              const { pointerId, clientX: x, clientY: y } = event;
              fingers.current.set(pointerId, { x, y, hold: key === "back" ? clearSoon(pointerId) : undefined });
            }}
            // Not on a click: with two thumbs one key goes down before the other is up, and then there is none.
            onPointerUp={(event) => {
              const from = letGo(event);
              pressed.current = event.timeStamp;
              if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) <= STEADY) press(boxOf(box), key);
            }}
            onPointerCancel={letGo}
            onContextMenu={(event) => event.preventDefault()}
            // From a screen reader there is only this one.
            onClick={(event) => {
              if (event.timeStamp - pressed.current > 700) press(boxOf(box), key);
            }}
            sx={{
              height: "var(--key)",
              borderRadius: "14px",
              bgcolor: digit ? tokens.soft : tokens.softOver,
              color: digit ? tokens.ink : tokens.inkSoft,
              fontSize: 24,
              fontWeight: 600,
              lineHeight: 1,
              touchAction: "manipulation",
              transition: "background-color .25s, transform .12s",
              "&:active": { opacity: 1, bgcolor: tokens.sand, transform: "scale(.96)", transition: "none" },
            }}
          >
            {FACES[key] ?? key}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
