"use client";

import { Amount, Box, ButtonBase, Typography } from "@/components/ui";
import { figure, heading, tokens } from "@/core/theme/theme";
import { ExpandLess, ExpandMore } from "@mui/icons-material";
import type { CSSProperties, HTMLAttributes, MouseEventHandler, ReactNode } from "react";
import { balanceColor } from "../utils/drcr";
import { type Colour, NO_GROUP } from "./colours";
import { GAP, LINE, NOTE, PAD, SIZES } from "./measure";

const { phone, wide } = SIZES;
const px = (sides: number[]) => sides.map((side) => `${side}px`).join(" ");
const both = (size: keyof typeof phone) => ({ xs: phone[size], md: wide[size] });

/** What is in this element can use the colour: `var(--c)`, `var(--on)` to write on it and `var(--tint)` for a card on it. */
export const inColour = ({ c, on, tint }: Colour = NO_GROUP) => ({ "--c": c, "--on": on, "--tint": tint }) as CSSProperties;

/** A group in its colour, with what belongs to it. One inside another lies in it on a lighter ground. */
export function Block({ colour, inner, children, ...rest }: { colour?: Colour; inner?: boolean; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  return (
    <Box
      component="section"
      style={inner ? undefined : inColour(colour)}
      sx={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minWidth: 0,
        p: px(inner ? PAD.inner : PAD.block),
        borderRadius: inner ? "12px" : "16px",
        bgcolor: inner ? "rgba(255,255,255,.5)" : "var(--c)",
        color: "var(--on)",
        "& :focus-visible": { outlineColor: "var(--on)", outlineOffset: 1 },
      }}
      {...rest}
    >
      {children}
    </Box>
  );
}

/** Its name and what it comes to. Pressed, it shows more. */
export function BlockHead({ name, value, dc, inner, onClick, title }: { name: ReactNode; value?: number; dc?: "Dr" | "Cr"; inner?: boolean; onClick?: MouseEventHandler; title?: string }) {
  const sx = {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    columnGap: 1,
    width: "100%",
    p: px(PAD.head),
    borderRadius: "10px",
    textAlign: "left",
    "&:hover h3": onClick ? { textDecoration: "underline", textDecorationThickness: "1.5px", textUnderlineOffset: "4px" } : undefined,
  } as const;
  const words = (
    <>
      <Typography component="h3" sx={{ minWidth: 0, fontWeight: 600, fontSize: both(inner ? "innerHead" : "head"), lineHeight: LINE.name, overflowWrap: "anywhere" }}>
        {name}
      </Typography>
      {value === undefined ? null : (
        <Typography component="span" noWrap sx={{ fontWeight: 750, fontStretch: "78%", fontSize: both(inner ? "innerTotal" : "total"), lineHeight: LINE.total, letterSpacing: "-0.01em", "& .drcr": { fontSize: "0.62em" } }}>
          <Amount value={value} dc={dc} />
        </Typography>
      )}
    </>
  );
  return onClick ? <ButtonBase onClick={onClick} title={title} sx={sx}>{words}</ButtonBase> : <Box sx={sx}>{words}</Box>;
}

/** What a block of a page is about, and what there is to say of it at the end of the line. Pressed, it opens or closes. */
export function BlockTitle({ children, before, end, open, onClick }: { children: ReactNode; before?: ReactNode; end?: ReactNode; open?: boolean; onClick?: () => void }) {
  const Arrow = open ? ExpandLess : ExpandMore;
  const sx = { display: "flex", width: "100%", alignItems: "center", gap: 0.75, p: "3px 5px 5px", borderRadius: "10px", textAlign: "left" } as const;
  const words = (
    <>
      {before}
      <Typography component="h2" sx={{ ...heading, flex: 1, minWidth: 0, fontSize: 17, lineHeight: 1.2 }}>{children}</Typography>
      {end === undefined ? null : <Typography component="span" sx={{ flexShrink: 0, fontSize: 13, lineHeight: 1.3, color: "text.secondary" }}>{end}</Typography>}
      {onClick ? <Arrow sx={{ fontSize: 20, color: "text.secondary" }} /> : null}
    </>
  );
  return onClick ? <ButtonBase aria-expanded={open} onClick={onClick} sx={{ ...sx, minHeight: 32 }}>{words}</ButtonBase> : <Box sx={sx}>{words}</Box>;
}

/** The light cards in a block: as many beside each other as their words allow. They fill the block to its end. */
export const chips = { flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", gap: `${GAP.cards}px` } as const;

export const chip = {
  flex: "1 1 auto",
  minWidth: both("cardWidth"),
  minHeight: both("cardHeight"),
  maxWidth: "100%",
  p: { xs: `${phone.cardY}px ${phone.cardX}px`, md: `${wide.cardY}px ${wide.cardX}px` },
  borderRadius: "11px",
  bgcolor: "var(--tint)",
  color: tokens.ink,
  textAlign: "left",
  transition: "transform .16s, box-shadow .16s, background-color .16s",
  "&:active": { opacity: 1, transform: "scale(.97)" },
  "@media (hover: hover)": { "&:hover": { zIndex: 1, bgcolor: "#fff", boxShadow: "0 0 0 2px #fff, 0 6px 16px -6px rgba(0,0,0,.4)" } },
} as const;

/** Its words stand in the middle of its height, from the left. */
export const chipWords = { display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "center" } as const;

/** The two lines of a card: a name, and its balance below it. The only book of a group has the group's balance and says its name alone. */
export function ChipText({ name, value, dc, sign, note }: { name: string; value?: number; dc?: "Dr" | "Cr"; sign?: "+" | "−"; note?: ReactNode }) {
  return (
    <>
      <Typography component="span" sx={{ width: "100%", fontWeight: 600, fontSize: both("card"), lineHeight: LINE.name, overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflowWrap: "anywhere" }}>
        {name}
      </Typography>
      {value === undefined ? null : (
        <Typography component="span" noWrap sx={{ ...figure, fontSize: both("figure"), lineHeight: LINE.figure, color: value ? balanceColor(value) : "text.secondary" }}>
          {sign}
          <Amount value={value} dc={dc} />
        </Typography>
      )}
      {note ? <Typography component="span" noWrap sx={{ fontSize: NOTE, lineHeight: LINE.figure, color: "text.secondary" }}>{note}</Typography> : null}
    </>
  );
}
