"use client";

import { Amount, Box, ButtonBase, Typography } from "@/components/ui";
import { inColour } from "@/core/group/Block";
import { bookColour } from "@/core/group/colours";
import { useGroupColours } from "@/core/group/useColours";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { figure, tokens } from "@/core/theme/theme";
import { ArrowForward } from "@mui/icons-material";
import { type ReactNode, type Ref, useRef } from "react";
import { balanceColor, drCr, kindOfRecord } from "../../utils/drcr";
import { effectOn } from "../effect";
import type { BookType } from "../_schema";
import { typeFromKey } from "../keyboardEntry";
import type { EntryBook, EntryForm } from "./useEntryForm";

export type Side = "book" | "linked";

/** The arrow between the tiles, and how far it reaches into each. */
const ARROW = { xs: 50, sm: 54 };
const REACH = { xs: "31px", sm: "36px" };

export const tiles = { position: "relative", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "6px" } as const;
/** A book's name in its tile. */
const nameLook = { fontSize: { xs: 16.5, sm: 17.5 }, fontWeight: 650, lineHeight: 1.18 } as const;

/** One of the two books of an entry, on the colour of its group. Pressed, it opens the list of books, or it has a box to type in. */
export function Tile({
  side,
  book,
  label,
  foot,
  problem,
  onClick,
  children,
}: {
  side: Side;
  book: EntryBook | null;
  label: ReactNode;
  foot?: ReactNode;
  problem?: string | null;
  onClick?: () => void;
  children: ReactNode;
}) {
  const colours = useGroupColours();
  const Tag = (onClick ? ButtonBase : Box) as typeof Box;
  return (
    <Tag
      data-side={side}
      onClick={onClick}
      style={inColour(bookColour(book, colours))}
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        justifyContent: "flex-start",
        minWidth: 0,
        minHeight: { xs: 88, sm: 96 },
        p: { xs: "9px 12px", sm: "11px 14px" },
        ...(side === "book" ? { pr: REACH } : { pl: REACH }),
        borderRadius: "18px",
        bgcolor: "var(--c)",
        color: "var(--on)",
        textAlign: "left",
        transition: "background-color .3s",
        "&:active": { opacity: 1 },
      }}
    >
      <Typography component="span" noWrap sx={{ fontSize: 13, lineHeight: 1.35, color: "text.secondary" }}>{label}</Typography>
      {children}
      <Typography component="span" noWrap={!problem} sx={{ mt: "auto", pt: "3px", ...(side === "book" ? { mr: "-12px" } : null), fontSize: 13.5, lineHeight: 1.3, ...(problem ? { fontWeight: 600, color: "error.main" } : null) }}>
        {problem ?? foot ?? "\u00a0"}
      </Typography>
    </Tag>
  );
}

/** What a book stands at, in the colour of its side. */
export function Stands({ book, balance = book.balance ?? 0, before }: { book: EntryBook; balance?: number; before?: ReactNode }) {
  return (
    <>
      {before}
      <Box component="span" sx={{ ...figure, color: balance ? balanceColor(balance) : "text.secondary" }}>
        <Amount value={balance} dc={balance ? drCr(balance, kindOfRecord(book.recordType)) : undefined} />
      </Box>
    </>
  );
}

/** "Book goes down (Cr)": what the entry does to it, and on which side of it that is written. Of the other book the side says enough. */
export function Goes({ side, change, book }: { side: Side; change: number; book: EntryBook | null }) {
  const on = book && change ? drCr(change, kindOfRecord(book.recordType)) : null;
  return (
    <>
      {side === "book" ? "Book " : "Linked book "}
      <Box component="span" sx={{ fontWeight: 600, color: balanceColor(change) }}>
        {side === "book" && change ? (change > 0 ? "goes up " : "goes down ") : null}
        {/* No room for it beside "goes down" on the smallest phones. */}
        {on ? <Box component="span" sx={side === "book" ? { "@media (max-width: 371.95px)": { display: "none" } } : undefined}>({on})</Box> : null}
      </Box>
    </>
  );
}

/** A name on a tile that is pressed. */
export function TileName({ book, problem }: { book: EntryBook | null; problem?: string | null }) {
  return (
    <Typography
      component="span"
      sx={{ ...nameLook, ...(book ? null : { fontWeight: 500, color: problem ? "error.main" : "text.secondary" }), overflow: "hidden", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflowWrap: "anywhere" }}
    >
      {book?.name ?? problem ?? "Pick a book"}
    </Typography>
  );
}

/** Money comes into the side that is debited: in an account that is up, in a ledger down. */
const comesIn = ({ book, type }: EntryForm) => drCr(type === "CR" ? 1 : -1, kindOfRecord(book?.recordType ?? "account-book")) === "Dr";

/** Which way the money goes. A press turns it round; C, + or ↑ and D, − or ↓ say which of the two. */
function Arrow({ form, buttonRef }: { form: EntryForm; buttonRef?: Ref<HTMLButtonElement> }) {
  const { type, setType, book } = form;
  const hasKeyboard = useHasKeyboard();
  const other = type === "CR" ? "DR" : "CR";
  return (
    <ButtonBase
      ref={buttonRef}
      data-entry-type={type}
      data-tip={hasKeyboard ? "C: CR · D: DR" : undefined}
      aria-label={`${type}: ${book?.name ?? "the book"} goes ${type === "CR" ? "up" : "down"}. Change to ${other}`}
      onClick={() => setType(other)}
      onKeyDown={(event) => {
        const next = typeFromKey(event.key) ?? (event.key === "ArrowLeft" || event.key === "ArrowRight" ? other : null);
        if (!next) return;
        event.preventDefault();
        setType(next);
      }}
      sx={{
        position: "absolute",
        zIndex: 1,
        left: "50%",
        top: "50%",
        width: ARROW,
        height: ARROW,
        flexDirection: "column",
        borderRadius: "50%",
        bgcolor: "#fff",
        color: type === "CR" ? "success.main" : "error.main",
        boxShadow: "0 0 0 5px #fff",
        transform: "translate(-50%, -50%)",
        transition: "color .2s, transform .16s, background-color .15s",
        "&:active": { opacity: 1, transform: "translate(-50%, -50%) scale(.93)" },
        "&:focus-visible": { outlineOffset: 0 },
        "@media (hover: hover)": { "&:hover": { bgcolor: tokens.soft } },
      }}
    >
      <ArrowForward
        sx={{ mb: "-3px", fontSize: 25, transform: comesIn(form) ? "rotate(-180deg)" : "none", transition: "transform .3s cubic-bezier(.3,1.4,.4,1)", "@media (prefers-reduced-motion: reduce)": { transition: "none" } }}
      />
      <Typography component="span" sx={{ fontSize: 12.5, fontWeight: 750, lineHeight: 1 }}>{type}</Typography>
    </ButtonBase>
  );
}

/**
 * The two books of an entry side by side, and between them the way the money
 * goes. Each says what the entry does to it, and what it stands at with it.
 */
export function EntryTiles({
  form,
  onPick,
  picker,
  pairRef,
  arrowRef,
}: {
  form: EntryForm;
  /** A press on a tile opens the list of books. */
  onPick?: (side: Side) => void;
  /** Or a box in it to type the name in. */
  picker?: (side: Side) => ReactNode;
  pairRef?: Ref<HTMLDivElement>;
  arrowRef?: Ref<HTMLButtonElement>;
}) {
  const { book, linked, lines, type, amount } = form;
  const ours = book && { type, amount: 1, primaryBook: book.id, primaryBookType: book.recordType as BookType };
  const tile = (side: Side) => {
    const own = side === "book" ? book : linked;
    const problem = form.problem(side);
    const change = side === "book" ? (type === "CR" ? 1 : -1) : ours && linked ? effectOn(linked.id, { ...ours, secondaryBook: linked.id, secondaryBookType: linked.recordType as BookType }) : 0;
    const after = own && form.balanceAfter(own);
    return (
      <Tile
        side={side}
        book={own}
        label={<Goes side={side} change={change} book={own} />}
        problem={picker || own ? problem : null}
        foot={own ? <Stands book={own} balance={after ?? undefined} before={after === null ? null : "After "} /> : null}
        onClick={onPick && (() => onPick(side))}
      >
        {picker ? picker(side) : <TileName book={own} problem={problem} />}
      </Tile>
    );
  };
  return (
    <Box ref={pairRef} data-tiles sx={tiles}>
      {tile("book")}
      <Arrow form={form} buttonRef={arrowRef} />
      {lines ? (
        <Tile
          side="linked"
          book={null}
          label="Linked books"
          foot={
            <Box component="span" role="status" sx={{ fontWeight: 600, color: form.left ? "error.main" : "text.secondary" }}>
              {form.left ?? (amount && lines.every((line) => line.amount) ? "Adds up" : "Shared below")}
            </Box>
          }
        >
          <Typography component="span" sx={nameLook}>{lines.length} books</Typography>
        </Tile>
      ) : (
        tile("linked")
      )}
    </Box>
  );
}

/**
 * After "save and next" the money goes over from one tile to the other, on a
 * picture of the two as they were: the form itself is ready for the next entry.
 */
export function useCoin(form: EntryForm) {
  const pair = useRef<HTMLDivElement>(null);
  /** Before saving. What it gives makes the coin go. */
  const lift = (text: string) => {
    const box = pair.current;
    if (!box || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => undefined;
    const picture = box.cloneNode(true) as HTMLElement;
    const back = comesIn(form);
    picture.querySelectorAll("[id]").forEach((part) => part.removeAttribute("id"));
    picture.inert = true;
    picture.setAttribute("aria-hidden", "true");
    Object.assign(picture.style, { position: "absolute", inset: "0", zIndex: "2", pointerEvents: "none" });
    const coin = document.createElement("div");
    coin.textContent = text;
    Object.assign(coin.style, {
      position: "absolute",
      zIndex: "2",
      left: "50%",
      top: "50%",
      padding: "6px 14px",
      borderRadius: "99px",
      background: tokens.sand,
      fontSize: "17px",
      fontWeight: "750",
      fontStretch: "84%",
      whiteSpace: "nowrap",
      boxShadow: tokens.shadowMd,
    });
    picture.append(coin);
    return () => {
      box.append(picture);
      const half = (box.offsetWidth + 6) / 4;
      const at = (part: number, up = 0) => `translate(-50%, -50%) translate(${Math.round(part * half * (back ? -1 : 1))}px, ${-up}px)`;
      coin.animate([{ transform: `${at(-1)} scale(.8)` }, { transform: `${at(0, 16)} scale(1.08)`, offset: 0.5 }, { transform: `${at(1)} scale(.9)` }], { duration: 520, easing: "cubic-bezier(.4,.1,.3,1)", fill: "forwards" });
      const fade = picture.animate([{ opacity: 1 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], 720);
      fade.onfinish = fade.oncancel = () => picture.remove();
    };
  };
  return { pair, lift };
}
