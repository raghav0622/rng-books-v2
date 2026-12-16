"use client";
import { alphabetical } from "../utils/sortOrder";

import { drCr, money } from "../utils/drcr";
import { BookQuickMenu } from "../book/BookQuickMenu";
import { useStatementPreview } from "./StatementPreview";
import { currency, fireDateString } from "@/schema-utils";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import Link from "next/link";
import { useParams } from "next/navigation";
import React from "react";
import { AccountBook } from "../account/_schema";
import { Group, GroupsWatch } from "../group";
import { useFYWatch } from "../state";

function BookFace({
  fyId,
  kind,
  id,
  name,
  balance,
  lastTransactionDate,
}: {
  fyId: string;
  kind: "account" | "ledger";
  id: string;
  name: string;
  balance: number;
  lastTransactionDate?: AccountBook["lastTransactionDate"];
}) {
  const href = `/company/${fyId}/${kind}/${id}`;
  const positive = balance >= 0;
  const openPreview = useStatementPreview();

  return (
    <Box
      sx={{
        position: "relative",
        height: "100%",
        display: "flex",
        alignItems: "center",
        borderRadius: 2.5,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        transition: "border-color .15s, box-shadow .15s",
        "&:hover": { borderColor: "#A1A1AA", boxShadow: "0 6px 18px -10px rgba(0,0,0,.25)" },
      }}
    >
    <ButtonBase
      onClick={(event) => {
        if (openPreview) {
          event.preventDefault();
          openPreview({ type: "book", id, recordType: kind === "account" ? "account-book" : "ledger-book" });
        }
      }}
      LinkComponent={Link}
      href={href}
      sx={{
        flex: 1,
        minWidth: 0,
        height: "100%",
        display: "flex",
        flexDirection: { xs: "column", sm: "row" },
        alignItems: { xs: "stretch", sm: "center" },
        justifyContent: "flex-start",
        gap: { xs: 0.25, sm: 1.25 },
        px: { xs: 1, sm: 1.25 },
        py: { xs: 0.75, sm: 1 },
        textAlign: "left",
        borderRadius: 2.5,
        pr: 0.5,
      }}
    >
      <Box
        sx={{
          width: 34,
          height: 34,
          flexShrink: 0,
          borderRadius: 2,
          display: { xs: "none", sm: "grid" },
          placeItems: "center",
          fontWeight: 800,
          fontSize: 14,
          color: "text.secondary",
          bgcolor: "#F4F4F5",
        }}
      >
        {name?.[0]?.toUpperCase()}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography noWrap sx={{ fontWeight: 650, fontSize: { xs: 12.5, sm: 13.5 }, lineHeight: 1.3 }}>
          {name}
        </Typography>
        <Typography noWrap sx={{ fontSize: 11.5, color: "text.secondary", display: { xs: "none", sm: "block" } }}>
          {lastTransactionDate !== undefined
            ? fireDateString(lastTransactionDate)
            : "No entries"}
        </Typography>
      </Box>
      <Box sx={{ flexShrink: 0, display: "flex", alignItems: "baseline", justifyContent: { xs: "flex-start", sm: "flex-end" }, gap: 0.5, pt: { xs: 0.25, sm: 0 }, borderTop: { xs: "1px dashed #E4E4E7", sm: "none" } }}>
        <Typography
          sx={{
            fontWeight: 750,
            fontSize: { xs: 12.5, sm: 13.5 },
            lineHeight: 1.3,
            color: positive ? "success.main" : "error.main",
            whiteSpace: "nowrap",
          }}
        >
          {currency(balance).trim()}
        </Typography>
        <Typography sx={{ fontSize: 10.5, fontWeight: 700, color: "text.secondary", letterSpacing: 0.6 }}>
          {drCr(balance, kind)}
        </Typography>
      </Box>
    </ButtonBase>
      <Box sx={{ pr: { xs: 0, sm: 0.5 }, alignSelf: { xs: "flex-start", sm: "center" } }}>
        <BookQuickMenu kind={kind} id={id} />
      </Box>
    </Box>
  );
}

const AccountCard = React.memo(function AccountCard({
  entry,
  fyId,
}: {
  entry: GroupsWatch;
  fyId: string;
}) {
  const fy = useFYWatch();
  const stored = fy.accounts.find((account) => account.id === entry.id);
  return (
    <BookFace
      fyId={fyId}
      kind="account"
      id={entry.id}
      name={stored?.name || entry.name}
      balance={stored?.balance ?? entry.balance}
      lastTransactionDate={stored?.lastTransactionDate}
    />
  );
});

const LedgerCard = React.memo(function LedgerCard({
  entry,
  fyId,
}: {
  entry: GroupsWatch;
  fyId: string;
}) {
  const fy = useFYWatch();
  const stored = fy.ledgers.find((ledger) => ledger.id === entry.id);
  return (
    <BookFace
      fyId={fyId}
      kind="ledger"
      id={entry.id}
      name={stored?.name || entry.name}
      balance={stored?.balance ?? entry.balance}
      lastTransactionDate={stored?.lastTransactionDate}
    />
  );
});

const BookCard: React.FC<{ entry: GroupsWatch; fyId: string }> = ({
  entry,
  fyId,
}) =>
  entry.recordType === "account-book" ? (
    <AccountCard entry={entry} fyId={fyId} />
  ) : (
    <LedgerCard entry={entry} fyId={fyId} />
  );

/** "pos" keeps books with a balance >= 0, "neg" the rest (display only). */
export type BookSide = "pos" | "neg";

const onSide = (balance: number, side?: BookSide) =>
  !side || (side === "pos" ? balance >= 0 : balance < 0);

/** Sum of the books on one side, through nested groups. */
function sideTotal(group: Group, side?: BookSide): number {
  if (!side) return group.balance;
  return (group.watch ?? []).reduce((sum, entry) => {
    if (entry.recordType === "group") return sum + sideTotal(entry as Group, side);
    return onSide(entry.balance, side) ? sum + entry.balance : sum;
  }, 0);
}

function hasBooksOnSide(group: Group, side?: BookSide): boolean {
  return (group.watch ?? []).some((entry) =>
    entry.recordType === "group" ? hasBooksOnSide(entry as Group, side) : onSide(entry.balance, side)
  );
}

export const DisplayGroup: React.FC<{
  group: Group;
  fyId: string;
  depth?: number;
  parentName?: string;
  side?: BookSide;
  /** Side filter, but laid out full width (the other side is empty). */
  wide?: boolean;
  /** The total is already shown just above (same as the side total). */
  hideTotal?: boolean;
}> = ({ group, fyId, depth = 0, parentName, side, wide, hideTotal }) => {
  // Narrow column layout only when sharing the row with the other side.
  const narrow = !!side && !wide;
  const books = alphabetical(
    group.watch.filter((entry) => entry.recordType !== "group" && onSide(entry.balance, side))
  );
  const children = alphabetical(
    group.watch.filter((entry) => entry.recordType === "group" && hasBooksOnSide(entry as Group, side))
  ) as Group[];

  if (books.length === 0 && children.length === 0) {
    return null;
  }

  const total = sideTotal(group, side);
  const positive = total >= 0;
  // A sub-group named like its parent (e.g. Capital A/c inside Capital A/c)
  // would only repeat the same heading and total, so it gets none.
  const repeatsParent =
    depth > 0 && !!parentName && parentName.trim().toLowerCase() === group.name.trim().toLowerCase();

  return (
    <Box
      sx={
        depth === 0
          ? {
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: 4,
              p: { xs: narrow ? 0.75 : 1.25, sm: 1.5 },
              boxShadow: "0 1px 2px rgba(16,24,64,.04)",
            }
          : { pt: repeatsParent ? 0 : 1.25 }
      }
    >
      <Stack
        direction={{ xs: narrow ? "column" : "row", sm: "row" }}
        alignItems={{ xs: narrow ? "flex-start" : "center", sm: "center" }}
        gap={{ xs: narrow ? 0.25 : 1, sm: 1 }}
        sx={{ mb: 1, px: 0.25, display: repeatsParent ? "none" : "flex" }}
      >
        {depth > 0 ? (
          <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "primary.main", flexShrink: 0, display: { xs: narrow ? "none" : "block", sm: "block" } }} />
        ) : null}
        <Typography
          noWrap
          sx={{
            fontWeight: depth === 0 ? 800 : 700,
            fontSize: depth === 0 ? 15 : 13,
            color: depth === 0 ? "text.primary" : "text.secondary",
            textTransform: depth === 0 ? "none" : "uppercase",
            letterSpacing: depth === 0 ? -0.2 : 0.6,
            flex: 1,
            minWidth: 0,
          }}
        >
          {group.name}
          <Box component="span" sx={{ ml: 1, color: "text.disabled", fontWeight: 600, fontSize: 12 }}>
            {books.length || ""}
          </Box>
        </Typography>
        {/* Group totals stay quiet (grey); colour is kept for side totals and books. */}
        <Box
          sx={{
            display: hideTotal ? "none" : "block",
            fontSize: depth === 0 ? { xs: 13, sm: 14 } : { xs: 12, sm: 12.5 },
            fontWeight: depth === 0 ? 800 : 700,
            whiteSpace: "nowrap",
            fontVariantNumeric: "tabular-nums",
            color: depth === 0 ? "text.primary" : "text.secondary",
          }}
        >
          {money(total, group.type === "Account" ? "account" : "ledger")}
        </Box>
      </Stack>
      {children.map((child) => (
        <DisplayGroup
          key={child.id}
          group={child}
          fyId={fyId}
          depth={depth + 1}
          parentName={group.name}
          side={side}
          wide={wide}
        />
      ))}
      {books.length > 0 ? (
        <Box
          sx={{
            pt: children.length ? 1.25 : 0,
            display: "grid",
            gap: { xs: 0.75, sm: 1 },
            gridTemplateColumns: {
              xs: narrow ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))",
              sm: narrow ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))",
              lg: narrow ? "minmax(0, 1fr)" : "repeat(3, minmax(0, 1fr))",
              xl: narrow ? "repeat(2, minmax(0, 1fr))" : "repeat(4, minmax(0, 1fr))",
            },
          }}
        >
          {books.map((watch) => (
            <BookCard key={watch.id} entry={watch} fyId={fyId} />
          ))}
        </Box>
      ) : null}
    </Box>
  );
};

export const DisplayGroups: React.FC<{
  watch: Group[];
  /** Statement-style split: left column (negative) and right column (positive). */
  split?: { left: string; right: string; kind: "account" | "ledger" };
}> = ({ watch: payload, split }) => {
  const fyId = useParams<{ id: string }>().id;

  if (split) {
    const columns: { label: string; side: BookSide }[] = [
      { label: split.left, side: "neg" },
      { label: split.right, side: "pos" },
    ];
    const filled = columns.filter((column) => payload.some((group) => hasBooksOnSide(group, column.side)));
    // Only one side has books: give it the full width, and show the empty side as one slim line.
    const oneSided = filled.length === 1;
    const heading = (column: { label: string; side: BookSide }, total: number) => (
      <Stack
        direction={{ xs: oneSided ? "row" : "column", sm: "row" }}
        alignItems={{ xs: oneSided ? "baseline" : "stretch", sm: "baseline" }}
        justifyContent="space-between"
        gap={1}
        sx={{ px: 0.5 }}
      >
        <Typography sx={{ fontSize: { xs: 10.5, sm: 11.5 }, fontWeight: 700, letterSpacing: 0.8, textTransform: "uppercase", color: "text.secondary" }}>
          {column.label}
        </Typography>
        <Typography sx={{ fontSize: { xs: 12.5, sm: 14 }, fontWeight: 800, whiteSpace: "nowrap", color: total === 0 ? "text.disabled" : total >= 0 ? "success.main" : "error.main" }}>
          {total === 0 ? "Nil" : money(total, split.kind)}
        </Typography>
      </Stack>
    );
    return (
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: oneSided ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))",
          gap: { xs: 0.75, md: 2 },
          alignItems: "start",
        }}
      >
        {(oneSided ? [...columns.filter((c) => !filled.includes(c)), ...filled] : columns).map((column) => {
          const total = payload.reduce((sum, group) => sum + sideTotal(group, column.side), 0);
          const groups = payload.filter((group) => hasBooksOnSide(group, column.side));
          if (oneSided && !groups.length) {
            return (
              <Box key={column.side} sx={{ border: 1, borderColor: "divider", borderStyle: "dashed", borderRadius: 3, px: 1, py: 0.75 }}>
                {heading(column, total)}
                <Typography sx={{ fontSize: 12, color: "text.secondary", px: 0.5 }}>Nothing on this side.</Typography>
              </Box>
            );
          }
          return (
            <Stack key={column.side} spacing={{ xs: 0.75, md: 1.5 }} sx={{ minWidth: 0 }}>
              {heading(column, total)}
              {groups.length ? (
                groups.map((group) => (
                  <DisplayGroup
                    key={group.id}
                    group={group}
                    fyId={fyId}
                    side={column.side}
                    wide={oneSided}
                    hideTotal={groups.length === 1}
                  />
                ))
              ) : (
                <Typography sx={{ fontSize: 13, color: "text.secondary", px: 0.5, py: 2 }}>Nothing on this side.</Typography>
              )}
            </Stack>
          );
        })}
      </Box>
    );
  }

  return (
    <Stack spacing={1.5}>
      {payload.map((group) => (
        <DisplayGroup key={group.id} group={group} fyId={fyId} />
      ))}
    </Stack>
  );
};
