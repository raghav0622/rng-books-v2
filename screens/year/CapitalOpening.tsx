"use client";

import { useCapitalVoucherAPI, useFYWatch } from "@/core";
import { Block, BlockHead } from "@/core/group/Block";
import { CAPITAL_ACCOUNT_GROUP_ID } from "@/core/group/_schema";
import { FIXED_SPACE } from "@/core/group/measure";
import { useGroupColours } from "@/core/group/useColours";
import type { OwnBlock } from "@/core/report/Statement";
import { NAME_GAP, type TableRow } from "@/core/report/statementTable";
import { TableLine } from "@/core/report/StatementTables";
import { fireDate } from "@/schema-utils";
import { EditOutlined } from "@mui/icons-material";
import { TextField } from "@mui/material";
import { Box, IconButton } from "@/components/ui";
import { useState } from "react";

const PENCIL = 30;
export const openingBlock = (value: number): OwnBlock => ({ load: { id: "opening", name: "Opening capital", value, headEnd: PENCIL }, node: <CapitalOpening /> });

/** What the owner had in the books when the year began. It is an entry of its own and is changed right where it stands: `box` is there while it is. */
function useOpening() {
  const fy = useFYWatch();
  const { upsertCapitalOpen } = useCapitalVoucherAPI();
  const current = fy.capitalBackForward ?? 0;
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const next = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(next) && next !== current) upsertCapitalOpen(next, fireDate(fy.fyStart));
    setDraft(null);
  };

  const box =
    draft === null ? null : (
      <TextField
        autoFocus
        fullWidth
        size="small"
        type="number"
        label="Opening capital"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            (event.target as HTMLInputElement).blur();
          }
          if (event.key === "Escape") setDraft(null);
        }}
        inputProps={{ step: "0.01" }}
        sx={{ "& .MuiOutlinedInput-root": { bgcolor: "#fff" } }}
      />
    );
  return { current, box, change: fy.locked || draft !== null ? undefined : () => setDraft(String(current)) };
}

function CapitalOpening() {
  const fy = useFYWatch();
  const colours = useGroupColours();
  const { current, box, change } = useOpening();
  return (
    <Block colour={colours.get(CAPITAL_ACCOUNT_GROUP_ID)}>
      <Box sx={{ position: "relative", pr: fy.locked ? 0 : `${PENCIL}px` }}>
        <BlockHead name="Opening capital" value={current} />
        {change ? (
          <IconButton
            aria-label="Change the opening capital"
            title="Change"
            onClick={change}
            sx={{ position: "absolute", top: { xs: -8, md: -5 }, right: { xs: -5, md: -3 }, width: { xs: 38, md: 32 }, height: { xs: 38, md: 32 }, p: 0, color: "inherit" }}
          >
            <EditOutlined sx={{ fontSize: 18 }} />
          </IconButton>
        ) : null}
      </Box>
      {box}
    </Block>
  );
}

/** The same as a line of the table: pressed, it can be typed over. */
export function OpeningLine({ row }: { row: TableRow }) {
  const { box, change } = useOpening();
  if (box) return <Box sx={{ p: "9px 6px 6px" }}>{box}</Box>;
  // The pencil can stand in the space before the amount: on a phone it would go to a second line for want of one or two pixels.
  return <TableLine row={row} onClick={change} mark={change ? <>{FIXED_SPACE}<EditOutlined aria-label="Change" sx={{ fontSize: 15, verticalAlign: "-2.5px", mr: `-${NAME_GAP}px`, color: "text.secondary" }} /></> : null} />;
}
