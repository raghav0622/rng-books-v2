"use client";

import { Box, ButtonBase, IconButton, Menu, Stack, Typography } from "@/components/ui";
import { tokens } from "@/core/theme/theme";
import { YearProvider } from "@/core/year/context";
import type { BookType } from "../_schema";
import { effectOn } from "../effect";
import { Close, ExpandMore } from "@mui/icons-material";
import { Button, CircularProgress, ListItemText, MenuItem } from "@mui/material";
import { ReactNode, useState } from "react";
import { type Side, Goes, Stands, Tile, TileName, tiles } from "./EntryTiles";
import type { TwinForm } from "./useTwin";

/** What saving does to the entry in the other company, while its box is closed. */
export function TwinNote({ twin }: { twin: TwinForm }) {
  if (twin.on || !(twin.note || twin.problem)) return null;
  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 40, px: 1.5, borderRadius: "14px", bgcolor: twin.leaving ? "error.light" : tokens.soft }}>
      <Typography role="status" sx={{ flex: 1, fontSize: 13.5, fontWeight: 600, color: twin.leaving ? "error.main" : "text.secondary" }}>
        {twin.problem ?? twin.note}
      </Typography>
      {twin.leaving ? <Button size="small" onClick={twin.open}>Keep it there</Button> : null}
    </Stack>
  );
}

/** The other company, and its two books in tiles of their own. */
export function TwinBooks({ twin, onPick, picker, tried }: { twin: TwinForm; onPick?: (side: Side) => void; picker?: (side: Side) => ReactNode; tried: boolean }) {
  const { company, others, type, problem, note } = twin;
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (!twin.on) return null;
  const pick = others.length > 1 || !company;
  const text = problem && (tried || !twin.ready) ? problem : note;
  const tile = (side: Side) => {
    const book = twin[side];
    const [first, second] = [twin.book, twin.linked];
    const change =
      book && first && type
        ? effectOn(book.id, { type, amount: 1, primaryBook: first.id, primaryBookType: first.recordType as BookType, secondaryBook: second?.id, secondaryBookType: second?.recordType as BookType })
        : 0;
    const after = book && twin.balanceAfter(book);
    return (
      <Tile
        key={side}
        side={side}
        book={book}
        label={<Goes side={side} change={change} book={book} />}
        foot={book ? <Stands book={book} balance={after ?? undefined} before={after === null ? null : "After "} /> : null}
        onClick={onPick && (() => onPick(side))}
      >
        {picker ? picker(side) : <TileName book={book} />}
      </Tile>
    );
  };
  return (
    <Box role="group" aria-label="In another company too" data-twin sx={{ p: "5px", borderRadius: "23px", bgcolor: tokens.pale, boxShadow: `inset 0 0 0 1px ${tokens.line}` }}>
      <Stack direction="row" alignItems="center" sx={{ pl: 1.25, minHeight: 42 }}>
        <Typography component="span" sx={{ flexShrink: 0, mr: 0.75, fontSize: 14, color: "text.secondary" }}>Also in</Typography>
        <ButtonBase
          disabled={!pick}
          aria-haspopup={pick ? "menu" : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ minWidth: 0, minHeight: 40, px: 0.5, gap: 0.25, borderRadius: "8px", justifyContent: "flex-start", textAlign: "left" }}
        >
          <Typography component="span" sx={{ minWidth: 0, fontSize: 15.5, fontWeight: 650, lineHeight: 1.2, color: company ? "text.primary" : "text.secondary" }}>
            {company?.name ?? "Pick the company"}
          </Typography>
          {pick ? <ExpandMore sx={{ fontSize: 20, color: "text.secondary" }} /> : null}
        </ButtonBase>
        {twin.loading ? <CircularProgress size={16} sx={{ ml: 1, color: "text.secondary" }} /> : null}
        <Box sx={{ flex: 1 }} />
        <IconButton aria-label={`Not in ${company?.name ?? "another company"}`} onClick={twin.close} sx={{ width: 40, height: 40, color: "text.secondary" }}>
          <Close sx={{ fontSize: 18 }} />
        </IconButton>
      </Stack>
      {twin.ready && twin.yearId ? (
        // Its books, in the colours of its groups.
        <YearProvider fyId={twin.yearId}>
          <Box sx={tiles}>
            {tile("book")}
            {tile("linked")}
          </Box>
        </YearProvider>
      ) : null}
      {text ? (
        <Typography role="status" sx={{ px: 1.25, py: 0.75, fontSize: 13.5, lineHeight: 1.3, ...(problem === text && tried ? { fontWeight: 600, color: "error.main" } : { color: "text.secondary" }) }}>
          {text}
        </Typography>
      ) : null}
      {anchor ? (
        <Menu anchorEl={anchor} open onClose={() => setAnchor(null)} slotProps={{ paper: { sx: { minWidth: 220 } } }}>
          {others.map(({ id, name, year }) => (
            <MenuItem
              key={id}
              selected={id === company?.id}
              disabled={!year}
              onClick={() => {
                setAnchor(null);
                twin.setCompany(id);
              }}
            >
              <ListItemText primary={name} secondary={year ? undefined : "Has no such year yet"} />
            </MenuItem>
          ))}
        </Menu>
      ) : null}
    </Box>
  );
}
