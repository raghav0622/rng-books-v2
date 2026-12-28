"use client";

import { Box, ButtonBase, IconButton, Stack, Typography } from "@/components/ui";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { chosen, ruledOff, tokens, typeBox } from "@/core/theme/theme";
import { evaluateAmount } from "@/core/voucher/keyboardEntry";
import { BackspaceOutlined, Close } from "@mui/icons-material";
import { Button, InputBase } from "@mui/material";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { commas, rupees, useKept, usePlace, Work } from "./parts";
import { GST_RATES, gst, isPlain, plain, tapeText, tapeTotal, type TapeLine, written } from "./sums";

const KEYS = ["C", "%", "back", "/", "7", "8", "9", "*", "4", "5", "6", "-", "1", "2", "3", "+", "00", "0", ".", "="];
const SAID: Record<string, string> = { "/": "÷", "*": "×", "-": "−" };
const NAMED: Record<string, string> = { C: "Clear", back: "Delete the last one", "/": "Divide", "*": "Times", "-": "Minus", "+": "Plus", "=": "Equals", "%": "Percent" };

/**
 * An adding machine with its paper: every sum stays on the tape and is in the
 * total, a line can be used again or taken out.
 */
export function Tape() {
  const { window: inWindow } = usePlace();
  const typing = useHasKeyboard();
  const [{ lines, rate }, keep] = useKept<{ lines: TapeLine[]; rate: number }>("tape", { lines: [], rate: 18 });
  const [text, setText] = useState("");
  const box = useRef<HTMLInputElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const now = evaluateAmount(text);
  const last = lines[lines.length - 1];
  const total = tapeTotal(lines);

  useEffect(() => {
    paper.current?.scrollTo({ top: paper.current.scrollHeight });
  }, [lines.length]);

  const add = (line: TapeLine) => {
    keep({ lines: [...lines.slice(-199), line] });
    setText("");
  };
  /** A sum that starts with + × or ÷ goes on from the last answer. */
  const type = (next: string) => setText(/^\s*[+*/×÷]/.test(next) && last ? commas(last.value) + next.trim() : next);
  const equals = () => {
    if (now !== null) add({ text: text.trim(), value: now });
  };
  /** On what is typed, or else on the last line. */
  const withGst = (inside: boolean) => {
    const base = now ?? last?.value;
    if (!base) return;
    const bill = gst({ amount: base, rate, inside, away: false });
    const line = { text: `${commas(base)} ${inside ? "−" : "+"} GST ${rate}%`, value: inside ? bill.taxable : bill.total };
    // The line it was worked out from is not in the total twice.
    keep({ lines: [...(now === null ? lines.slice(0, -1) : lines), line] });
    setText("");
  };
  const press = (key: string) => {
    if (key === "=") equals();
    else if (key === "C") (text ? setText("") : keep({ lines: [] }));
    else if (key === "back") setText(text.slice(0, -1));
    else type(text + key);
    if (typing) box.current?.focus();
  };

  // One sum, not yet on the tape, is an answer too.
  const amount = now ?? (lines.length ? total : null);
  const answer = amount
    ? { amount, value: rupees(amount), text: tapeText(now === null ? lines : [...lines, { text, value: now }]), entry: amount > 0 ? { prefill: { amount } } : null }
    : null;

  return (
    <Work answer={answer}>
      <Box sx={{ border: `1px solid ${tokens.line}`, borderBottom: 0, borderRadius: "8px 8px 0 0", bgcolor: tokens.soft }}>
        <Box ref={paper} role="log" aria-label="Tape" sx={{ height: { xs: 132, md: 168 }, overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column", py: 0.75, "& > :first-of-type": { mt: "auto" } }}>
          {lines.length ? (
            lines.map((line, i) => (
              <Stack key={i} direction="row" alignItems="center" sx={{ flexShrink: 0, pl: 1.25, pr: 0.25, "& .out": { opacity: { md: 0 } }, "&:hover .out, & .out:focus-visible": { opacity: 1 } }}>
                <ButtonBase
                  aria-label={`Use ${plain(line.value)} again`}
                  onClick={() => (setText(text + commas(line.value)), box.current?.focus())}
                  sx={{ flex: 1, minWidth: 0, minHeight: { xs: 30, md: 22 }, justifyContent: "flex-end", gap: 1, fontSize: { xs: 14.5, md: 13 }, fontVariantNumeric: "tabular-nums" }}
                >
                  <Typography component="span" noWrap sx={{ flex: 1, minWidth: 0, textAlign: "left", fontSize: "inherit", color: "text.secondary" }}>
                    {isPlain(line) ? "" : written(line.text)}
                  </Typography>
                  <Box component="span" sx={{ fontWeight: 600 }}>{plain(line.value)}</Box>
                </ButtonBase>
                <IconButton className="out" size="small" aria-label={`Take out ${plain(line.value)}`} onClick={() => keep({ lines: lines.filter((_, at) => at !== i) })} sx={{ width: 28, height: 24, "& svg": { fontSize: 14 } }}>
                  <Close />
                </IconButton>
              </Stack>
            ))
          ) : (
            <Typography sx={{ m: "auto", px: 2, textAlign: "center", fontSize: 13, color: "text.secondary" }}>
              Type a number and {typing ? "press Enter" : "="}. All of them add up below.
            </Typography>
          )}
        </Box>
        <Stack direction="row" alignItems="baseline" gap={1} sx={{ mx: 1.25, py: 0.75, borderTop: `1px solid ${tokens.lineStrong}` }}>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            Total{lines.length > 1 ? ` of ${lines.length}` : ""}
          </Typography>
          {lines.length ? (
            <ButtonBase onClick={() => (keep({ lines: [] }), box.current?.focus())} sx={{ px: 0.75, borderRadius: "6px", fontSize: 13, fontWeight: 600, color: tokens.bronze, "&:hover": { bgcolor: tokens.wash } }}>
              Clear
            </ButtonBase>
          ) : null}
          <Box sx={{ flex: 1 }} />
          <Typography aria-live="polite" sx={{ ...ruledOff, fontSize: { xs: 20, md: 18 }, fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>{rupees(total)}</Typography>
        </Stack>
      </Box>
      {/* Torn off the roll. */}
      <Box aria-hidden sx={{ height: 7, mb: 1, bgcolor: tokens.soft, backgroundImage: `linear-gradient(135deg, transparent 50%, #fff 50%), linear-gradient(225deg, transparent 50%, #fff 50%)`, backgroundSize: "10px 7px" }} />

      <Stack direction="row" alignItems="center" sx={{ ...typeBox, pl: 1.25, pr: 1, height: { xs: 48, md: 40 } }}>
        <InputBase
          inputRef={box}
          // The page's own first box where there is a keyboard; on a phone its keys are below.
          autoFocus={typing || !!inWindow}
          value={text}
          placeholder="0"
          onChange={(event) => type(event.target.value)}
          onKeyDown={(event: KeyboardEvent) => {
            if (event.key === "Enter" || event.key === "=") {
              event.preventDefault();
              equals();
            } else if (event.key === "Escape" && text) {
              event.stopPropagation();
              setText("");
            }
          }}
          inputProps={{ inputMode: typing ? "decimal" : "none", autoComplete: "off", "aria-label": "Sum" }}
          sx={{ flex: 1, "& input": { p: 0, fontSize: { xs: "20px !important", md: 16 }, fontWeight: 600 } }}
        />
        {now !== null && !isPlain({ text, value: now }) ? <Typography sx={{ ml: 1, fontSize: 14, fontWeight: 600, color: "text.secondary", whiteSpace: "nowrap" }}>= {plain(now)}</Typography> : null}
      </Stack>

      <Stack direction="row" gap={0.5} sx={{ mt: 0.75 }}>
        {[...GST_RATES].sort((a, b) => a - b).map((one) => (
          <ButtonBase key={one} aria-pressed={one === rate} aria-label={`GST ${one}%`} onClick={() => keep({ rate: one })} sx={{ flex: "1 1 0", height: { xs: 40, md: 30 }, borderRadius: "8px", border: `1px solid ${tokens.edge}`, fontSize: { xs: 14, md: 12.5 }, fontWeight: 600, bgcolor: "#fff", ...(one === rate ? { ...chosen, borderColor: "transparent" } : null) }}>
            {one}%
          </ButtonBase>
        ))}
        {([[false, "+ GST"], [true, "− GST"]] as const).map(([inside, name]) => (
          <Button key={name} variant="outlined" size="small" disabled={!(now ?? last?.value)} onClick={() => withGst(inside)} sx={{ flex: "1.7 1 0", minWidth: 0, minHeight: { xs: 40, md: 30 }, px: 0.5, whiteSpace: "nowrap" }}>
            {name}
          </Button>
        ))}
      </Stack>

      {typing ? null : (
        <Box sx={{ mt: 0.75, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 0.5 }}>
          {KEYS.map((key) => {
            const digit = /[\d.]/.test(key);
            return (
              <ButtonBase
                key={key}
                aria-label={NAMED[key] ?? key}
                onClick={() => press(key)}
                sx={{ height: 48, borderRadius: "9px", fontSize: 20, fontWeight: 600, border: `1px solid ${digit ? tokens.line : "transparent"}`, bgcolor: digit ? "#fff" : tokens.wash, ...(key === "=" ? chosen : null), "&:active": { opacity: 1, bgcolor: tokens.lineStrong } }}
              >
                {key === "back" ? <BackspaceOutlined sx={{ fontSize: 20 }} /> : (SAID[key] ?? key)}
              </ButtonBase>
            );
          })}
        </Box>
      )}
    </Work>
  );
}
