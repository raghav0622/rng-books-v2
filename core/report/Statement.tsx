"use client";

import { Amount, Box, ButtonBase } from "@/components/ui";
import { aboveEdge, figure } from "@/core/theme/theme";
import { tokens } from "@/core/theme/tokens";
import { useRouter } from "@/core/navigation/useRouter";
import { type ReactNode, useMemo } from "react";
import { Block, BlockHead, ChipText, chip, chipWords, chips } from "../group/Block";
import { CAPITAL_ACCOUNT_GROUP_ID, type Group } from "../group/_schema";
import { type Load, PAD } from "../group/measure";
import { useGroupColours } from "../group/useColours";
import { TwoWalls, Wall, type WallSide, useRoom } from "../group/Wall";
import { useFYWatch } from "../state";
import { type BookKind, drCr } from "../utils/drcr";
import type { StatementItem } from "./statementGroups";
import { type capitalSteps, groupSides, type StatementHalf } from "./statementSides";
import { useStatementPreview } from "./StatementPreview";

/** A book, or a group that is shown as one line. */
function ItemChip({ item, alone }: { item: StatementItem; alone?: boolean }) {
  const fy = useFYWatch();
  const openPreview = useStatementPreview();
  const router = useRouter();
  const { id, recordType } = item;
  return (
    <ButtonBase
      data-book={id}
      onClick={(event) => {
        if (recordType === "group") return openPreview?.({ type: "group", id });
        // Shift + click opens the book itself instead of the preview.
        if (event.shiftKey || !openPreview) router.push(`/company/${fy.id}/${recordType === "account-book" ? "account" : "ledger"}/${id}`);
        else openPreview({ type: "book", id, recordType });
      }}
      sx={{ ...chip, ...chipWords }}
    >
      <ChipText name={item.name} value={alone ? undefined : item.balance} />
    </ButtonBase>
  );
}

/** The only book of a group has the group's balance: its name is enough. */
const isAlone = (items: StatementItem[], total: number) => items.length === 1 && items[0].balance === total;
const cardsOf = (items: StatementItem[], total: number) => items.map((item) => ({ name: item.name, value: isAlone(items, total) ? undefined : item.balance }));

const Items = ({ items, total }: { items: StatementItem[]; /** What the head above them says. */ total: number }) => (
  <Box sx={chips}>
    {items.map((item) => (
      <ItemChip key={item.id} item={item} alone={isAlone(items, total)} />
    ))}
  </Box>
);

/** A block that is no group: the capital, and how much there was when the year began. */
export type OwnBlock = { load: Load; node: ReactNode };
type Side = { title: string; dc: "Dr" | "Cr"; half: StatementHalf; first?: OwnBlock | null };

function useSide({ title, dc, half, first }: Side): WallSide {
  const colours = useGroupColours();
  const openPreview = useStatementPreview();
  const blocks = useMemo(() => {
    const own: { load: Load; group?: { id: string }; items?: StatementItem[] }[] = [];
    const loose: StatementItem[] = [];
    half.sections.forEach((section) => {
      if (section.type === "group") own.push({ group: section.group, items: section.items, load: { id: section.group.id, name: section.group.name, value: section.total, cards: cardsOf(section.items, section.total) } });
      else if (section.item.recordType === "group") own.push({ group: section.item, load: { id: section.item.id, name: section.item.name, value: section.item.balance } });
      else loose.push(section.item);
    });
    const total = loose.reduce((sum, item) => sum + item.balance, 0);
    if (loose.length) own.push({ items: loose, load: { id: "loose", name: "Not in a group", value: total, cards: cardsOf(loose, total) } });
    if (half.forward) own.push({ load: { id: "forward", name: half.forward.name, value: half.forward.balance } });
    return own;
  }, [half]);
  const loads = useMemo(() => [...(first ? [first.load] : []), ...blocks.map((block) => block.load)], [first, blocks]);
  return {
    title,
    dc,
    loads,
    draw: (index) => {
      if (first && !index) return first.node;
      const { load, group, items } = blocks[first ? index - 1 : index];
      return (
        <Block colour={colours.get(group?.id ?? (load.id === "forward" ? CAPITAL_ACCOUNT_GROUP_ID : ""))}>
          <BlockHead name={load.name} value={load.value ?? 0} onClick={group ? () => openPreview?.({ type: "group", id: group.id }) : undefined} />
          {items ? <Items items={items} total={load.value ?? 0} /> : null}
        </Block>
      );
    },
  };
}

/** So far down a statement its total may come up first: not over the heading of one that only begins to show. */
const LATE = 132;

/**
 * A statement of two sides, every group in its colour, and below them that
 * both come to the same. That line stays in view while the statement is read.
 */
export function Statement({ left, right, total }: { left: Side; right: Side; total: number }) {
  return (
    <Box>
      <Box sx={{ mb: `-${LATE}px` }}>
        <TwoWalls left={useSide(left)} right={useSide(right)} />
      </Box>
      <Box
        role="group"
        aria-label="Total of both sides"
        sx={{
          ...figure,
          position: "sticky",
          bottom: aboveEdge,
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: { xs: 1.5, md: 2.5 },
          width: "fit-content",
          mx: "auto",
          mt: `${LATE + 8}px`,
          px: 2,
          minHeight: 38,
          borderRadius: "99px",
          fontSize: { xs: 16, md: 18 },
          bgcolor: "#fff",
          boxShadow: `0 0 0 1px ${tokens.line}, 0 10px 22px -12px rgba(44,40,36,.45)`,
        }}
      >
        <span><Amount value={total} /></span>
        <Box component="span" sx={{ width: 24, height: 24, display: "grid", placeItems: "center", borderRadius: "50%", bgcolor: tokens.earth, color: "#fff", fontSize: 18, fontWeight: 700, lineHeight: 1 }}>=</Box>
        <span><Amount value={total} /></span>
      </Box>
    </Box>
  );
}

const linesOf = (steps: ReturnType<typeof capitalSteps>) => ([["Opening", steps.opening], ["Income", steps.earned], ["Drawings and losses", steps.spent]] as [string, number][]).filter(([, amount]) => amount);

/** The capital on the Balance Sheet, and how it came to that. */
export const capitalBlock = (value: number, steps: ReturnType<typeof capitalSteps>, onClick: () => void): OwnBlock => ({
  load: { id: "capital", name: "Capital A/c", value, cards: linesOf(steps).map(([name, amount]) => ({ name, value: amount })) },
  node: <CapitalBlock value={value} steps={steps} onClick={onClick} />,
});

function CapitalBlock({ value, steps, onClick }: { value: number; steps: ReturnType<typeof capitalSteps>; onClick: () => void }) {
  const colours = useGroupColours();
  return (
    <Block colour={colours.get(CAPITAL_ACCOUNT_GROUP_ID)}>
      <BlockHead name="Capital A/c" value={value} onClick={onClick} />
      <Box sx={chips}>
        {linesOf(steps).map(([name, amount]) => (
          <ButtonBase key={name} onClick={onClick} sx={{ ...chip, ...chipWords }}>
            <ChipText name={name} value={amount} sign={name === "Opening" ? undefined : amount < 0 ? "−" : "+"} />
          </ButtonBase>
        ))}
      </Box>
    </Block>
  );
}

/** Groups that the statement above shows as one line each: here with all their books, on both sides where they have both. */
export function GroupStatements({ groups, kind }: { groups: Group[]; kind: BookKind }) {
  const colours = useGroupColours();
  const openPreview = useStatementPreview();
  const { ref, width } = useRoom();
  const blocks = useMemo(
    () =>
      groups.map((group) => {
        const { dr, cr, net } = groupSides(group);
        const sides = [dr, cr]
          .map((half, side) => {
            const items = half.sections.flatMap((section) => (section.type === "group" ? section.items : [section.item]));
            return { items, total: half.total, load: { id: String(side), name: drCr(side ? 1 : -1, kind), value: half.total, cards: cardsOf(items, half.total) } };
          })
          .filter((side) => side.items.length);
        const load: Load = { id: group.id, name: group.name, value: net, dc: drCr(net, kind), ...(sides.length > 1 ? { parts: sides.map((side) => side.load) } : { cards: sides[0]?.load.cards }) };
        return { group, sides, load };
      }),
    [groups, kind]
  );
  const loads = useMemo(() => blocks.map((block) => block.load), [blocks]);
  if (!groups.length) return null;
  return (
    <Box ref={ref}>
      <Wall loads={loads} width={width}>
        {(index, own) => {
          const { group, sides, load } = blocks[index];
          return (
            <Block colour={colours.get(group.id)}>
              <BlockHead name={group.name} value={load.value ?? 0} dc={load.dc} onClick={() => openPreview?.({ type: "group", id: group.id })} />
              {load.parts ? (
                <Wall inner loads={load.parts} width={own - 2 * PAD.block[1]}>
                  {(side) => (
                    <Block inner>
                      <BlockHead inner name={sides[side].load.name} value={sides[side].total} />
                      <Items {...sides[side]} />
                    </Block>
                  )}
                </Wall>
              ) : (
                sides.map((side) => <Items key={side.load.id} {...side} />)
              )}
            </Block>
          );
        }}
      </Wall>
    </Box>
  );
}
