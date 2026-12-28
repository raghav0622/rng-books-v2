"use client";

import { useCapitalVoucherAPI, useFYWatch } from "@/core";
import { Block, BlockHead } from "@/core/group/Block";
import { CAPITAL_ACCOUNT_GROUP_ID } from "@/core/group/_schema";
import { useGroupColours } from "@/core/group/useColours";
import type { OwnBlock } from "@/core/report/Statement";
import { fireDate } from "@/schema-utils";
import { EditOutlined } from "@mui/icons-material";
import { TextField } from "@mui/material";
import { Box, IconButton } from "@/components/ui";
import { useState } from "react";

const PENCIL = 30;
export const openingBlock = (value: number): OwnBlock => ({ load: { id: "opening", name: "Opening capital", value, headEnd: PENCIL }, node: <CapitalOpening /> });

/** What the owner had in the books when the year began. It is an entry of its own and is changed right here. */
function CapitalOpening() {
  const fy = useFYWatch();
  const colours = useGroupColours();
  const { upsertCapitalOpen } = useCapitalVoucherAPI();
  const current = fy.capitalBackForward ?? 0;
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const next = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(next) && next !== current) upsertCapitalOpen(next, fireDate(fy.fyStart));
    setDraft(null);
  };

  return (
    <Block colour={colours.get(CAPITAL_ACCOUNT_GROUP_ID)}>
      <Box sx={{ position: "relative", pr: fy.locked ? 0 : `${PENCIL}px` }}>
        <BlockHead name="Opening capital" value={current} />
        {fy.locked || draft !== null ? null : (
          <IconButton
            aria-label="Change the opening capital"
            title="Change"
            onClick={() => setDraft(String(current))}
            sx={{ position: "absolute", top: { xs: -8, md: -5 }, right: { xs: -5, md: -3 }, width: { xs: 38, md: 32 }, height: { xs: 38, md: 32 }, p: 0, color: "inherit" }}
          >
            <EditOutlined sx={{ fontSize: 18 }} />
          </IconButton>
        )}
      </Box>
      {draft === null ? null : (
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
      )}
    </Block>
  );
}
