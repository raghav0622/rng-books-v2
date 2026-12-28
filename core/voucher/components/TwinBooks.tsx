"use client";

import { Box, ButtonBase, IconButton, Menu, Stack, Typography } from "@/components/ui";
import { tokens } from "@/core/theme/theme";
import { Close, DomainAddOutlined, ExpandMore } from "@mui/icons-material";
import { Button, CircularProgress, ListItemText, MenuItem, SxProps } from "@mui/material";
import { ReactNode, useState } from "react";
import type { TwinForm } from "./useTwin";

/** For a payment between two companies of one person: it is written in both. */
export function TwinButton({ twin, sx }: { twin: TwinForm; sx?: SxProps }) {
  // On its way out it has a button of its own to stay.
  if (!twin.possible || twin.on || twin.leaving) return null;
  return (
    <Button variant="outlined" color="inherit" size="small" startIcon={<DomainAddOutlined />} onClick={twin.open} sx={sx}>
      Also in another company
    </Button>
  );
}

/** What saving does to the entry in the other company, while its box is closed. */
export function TwinNote({ twin }: { twin: TwinForm }) {
  if (twin.on || !(twin.note || twin.problem)) return null;
  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 40, px: 1.5, borderRadius: "10px", bgcolor: twin.leaving ? "error.light" : tokens.soft }}>
      <Typography role="status" sx={{ flex: 1, fontSize: 13.5, fontWeight: 600, color: twin.leaving ? "error.main" : "text.secondary" }}>
        {twin.problem ?? twin.note}
      </Typography>
      {twin.leaving ? <Button size="small" onClick={twin.open}>Keep it there</Button> : null}
    </Stack>
  );
}

/** The company, and by `picker` its two books. */
export function TwinBooks({ twin, picker, tried }: { twin: TwinForm; picker: (which: "book" | "linked") => ReactNode; tried: boolean }) {
  const { company, others, book, type, problem, note } = twin;
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (!twin.on) return null;
  const pick = others.length > 1 || !company;
  const text = problem && (tried || !twin.ready) ? problem : note ?? (book && type ? `${book.name} goes ${type === "CR" ? "up" : "down"} there` : null);
  return (
    <Box role="group" aria-label="In another company too" data-twin sx={{ border: 1, borderColor: "divider", borderRadius: "10px", overflow: "hidden", bgcolor: "#fff" }}>
      <Stack direction="row" alignItems="center" sx={{ pl: 1.75, pr: 0.5, minHeight: 46, bgcolor: tokens.soft }}>
        <Typography component="span" sx={{ flexShrink: 0, mr: 0.75, fontSize: 14, color: "text.secondary" }}>Also in</Typography>
        <ButtonBase
          disabled={!pick}
          aria-haspopup={pick ? "menu" : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
          sx={{ minWidth: 0, minHeight: 40, px: 0.5, gap: 0.25, borderRadius: "8px", justifyContent: "flex-start", textAlign: "left" }}
        >
          <Typography component="span" sx={{ minWidth: 0, fontSize: 15.5, fontWeight: 700, lineHeight: 1.2, color: company ? "text.primary" : "text.secondary" }}>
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
      {twin.ready ? (
        <Box sx={{ borderTop: 1, borderColor: "divider", "& > * + *": { borderTop: `1px solid ${tokens.line}` } }}>
          {picker("book")}
          {picker("linked")}
        </Box>
      ) : null}
      {text ? (
        <Typography role="status" sx={{ px: 1.75, py: 1, borderTop: `1px solid ${tokens.line}`, fontSize: 13, lineHeight: 1.3, color: problem === text && tried ? "error.main" : "text.secondary" }}>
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
