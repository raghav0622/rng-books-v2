"use client";

import { Box } from "@/components/ui";
import type { ReactNode } from "react";
import { Block, chips } from "../group/Block";
import { FIXED_SPACE, type Load, PAD } from "../group/measure";
import { Wall } from "../group/Wall";
import { type BookKind, drCr } from "../utils/drcr";
import type { BooksNode } from "./bookTableRows";

export type BookNode = BooksNode & { type: "book" };
export type GroupNode = BooksNode & { type: "group" };
/** A group with what it holds, and how much room that asks for. */
export type Wide = { node: GroupNode; books: BookNode[]; inside: Wide[]; load: Load & { name: string } };

export const booksIn = (nodes: BooksNode[]) => nodes.flatMap((node) => (node.type === "book" ? [node] : []));
type Size = { kind: BookKind; /** Buttons at the end of a head and of a card. */ headEnd?: number; cardEnd?: number; noteOf?: (book: BookNode) => string | undefined };
export const cardOf = (book: BookNode, { kind, noteOf }: Size) => ({ name: book.name, value: book.balance, dc: book.balance ? drCr(book.balance, kind) : undefined, note: noteOf?.(book) });

export function wideOf(node: GroupNode, size: Size): Wide {
  const { kind, headEnd, cardEnd } = size;
  const books = booksIn(node.inside);
  const inside = node.inside.flatMap((one) => (one.type === "group" ? [wideOf(one as GroupNode, size)] : []));
  const cards = books.map((book) => cardOf(book, size));
  return {
    node,
    books,
    inside,
    load: {
      id: node.id,
      name: node.name + FIXED_SPACE + node.books,
      value: node.balance,
      dc: node.balance ? drCr(node.balance, kind) : undefined,
      headEnd,
      cardEnd,
      ...(inside.length ? { parts: [...inside.map((one) => one.load), ...(cards.length ? [{ id: "own", cards, cardEnd }] : [])] } : { cards }),
    },
  };
}

/** What lies in a group: the groups in it as lighter blocks, and its own books as cards. */
export function GroupInside({ of, width, head, card }: { of: Wide; width: number; head: (node: GroupNode) => ReactNode; card: (book: BookNode) => ReactNode }) {
  const { load, inside, books } = of;
  const own = books.length ? <Box sx={chips}>{books.map(card)}</Box> : null;
  if (!load.parts) return own;
  return (
    <Wall inner loads={load.parts} width={width}>
      {(at, room) =>
        inside[at] ? (
          <Block inner aria-label={inside[at].node.name}>
            {head(inside[at].node)}
            <GroupInside of={inside[at]} width={room - 2 * PAD.inner[1]} head={head} card={card} />
          </Block>
        ) : (
          own
        )
      }
    </Wall>
  );
}
