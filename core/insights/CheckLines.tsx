"use client";

import { Amount, Box, Stack, Tip, Typography } from "@/components/ui";
import Link from "@/core/navigation/Link";
import { figure, tokens } from "@/core/theme/theme";
import { fireDateString } from "@/schema-utils";
import { ChatBubbleOutlineRounded, CheckRounded, UndoRounded } from "@mui/icons-material";
import { Button, Checkbox, Link as MuiLink, TextField } from "@mui/material";
import { useState } from "react";
import { useFYWatch } from "../state";
import type { BookEntry } from "../voucher/_schema";
import { EntryActions } from "../voucher/components/EntryActions";
import { type CheckNote, MUST_FIX, noteId } from "./checkNotes";
import type { CheckItem, Finding } from "./checks";

export const MAX_ITEMS = 12;
/** There are many blocks: those that are only good to look at start short. */
export const MAX_INFO = 4;

export type NoteActions = {
  notes: Map<string, CheckNote>;
  save: (check: string, items: CheckItem[], change: { fine?: boolean; comment?: string }) => void;
  /** Note ids ticked to be marked together. */
  picked: Set<string>;
  pick: (ids: string[], on: boolean) => void;
};

/** A small button in a line; with a finger it is a little higher. */
export const small = {
  minWidth: 0,
  minHeight: 30,
  px: 1.1,
  py: 0,
  borderRadius: "10px",
  fontSize: 13,
  whiteSpace: "nowrap",
  "& .MuiButton-startIcon": { mr: 0.5, ml: "-2px", "& > *:nth-of-type(1)": { fontSize: 16 } },
  "@media (pointer: coarse)": { minHeight: 36, fontSize: 13.5 },
} as const;

/** Said fine, and about the line as it stands now. */
const isFine = (note: CheckNote | undefined, item: CheckItem) => !!note?.fine && note.sign === (item.sign ?? "");

/** The entries behind one line, each to compare, open or delete. */
function Several({ entries }: { entries: BookEntry[] }) {
  const fy = useFYWatch();
  const name = (id?: string | null) => [...fy.accounts, ...fy.ledgers].find((book) => book.id === id)?.name;
  return (
    <Box sx={{ display: "grid", gap: "3px", mt: 0.75 }}>
      {entries.map((entry, index) => {
        const books = [name(entry.primaryBook), name(entry.secondaryBook)].filter(Boolean).join(" ↔ ");
        const more = [fireDateString(entry.date), entry.particular || "No narration", entry.reference ? `Ref ${entry.reference}` : ""].filter(Boolean).join(" · ");
        return (
          <Stack
            key={entry.id}
            data-entry-row
            tabIndex={0}
            aria-label={`Entry ${index + 1} of ${entries.length}, ${books}`}
            direction="row"
            gap={0.75}
            alignItems="center"
            sx={{ pl: 1, borderRadius: "9px", bgcolor: tokens.soft, "@media (hover: hover)": { "&:hover": { bgcolor: tokens.softOver } } }}
          >
            <Box sx={{ minWidth: 0, flex: 1, py: 0.5 }}>
              <Typography sx={{ fontSize: 13, fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere" }}>{books}</Typography>
              <Typography sx={{ fontSize: 12.5, lineHeight: 1.3, color: "text.secondary", overflowWrap: "anywhere" }}>{more}</Typography>
            </Box>
            <Typography component="span" noWrap sx={{ ...figure, fontSize: 14.5 }}>
              <Amount value={entry.amount} dc={entry.type === "CR" ? "Cr" : "Dr"} />
            </Typography>
            <Box sx={{ display: "flex", ml: "-6px" }}>
              <EntryActions entry={entry} />
            </Box>
          </Stack>
        );
      })}
    </Box>
  );
}

function Line({ item, base, check, actions, alone }: { item: CheckItem; base: string; check?: string; actions?: NoteActions; /** The only one of its check: that one's tick is enough. */ alone: boolean }) {
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const id = check ? noteId(check, item) : "";
  const note = actions?.notes.get(id);
  const fine = isFine(note, item);
  const several = (item.entries?.length ?? 0) > 1 ? (item.entries as BookEntry[]) : null;
  const single = several ? undefined : (item.entry as BookEntry | undefined);
  const mustFix = !!check && MUST_FIX.has(check);
  const keep = (change: { fine?: boolean }) => {
    if (check) actions?.save(check, [item], { comment: text, ...change });
    setWriting(false);
  };
  return (
    <Box sx={{ p: actions ? "6px 6px 6px 10px" : "5px 10px", borderRadius: "12px", bgcolor: "#fff" }}>
      {/* With an entry behind it, a click opens it to be put right. */}
      <Box {...(single ? { "data-entry-row": true, tabIndex: 0, "aria-label": item.label } : {})} sx={{ borderRadius: "9px" }}>
        <Stack direction="row" gap={0.75} alignItems="flex-start" sx={{ pr: actions ? 0.5 : 0 }}>
          {actions && check && !alone && !mustFix ? (
            <Checkbox checked={actions.picked.has(id)} onChange={(event) => actions.pick([id], event.target.checked)} inputProps={{ "aria-label": `Select ${item.label}` }} sx={{ p: "9px 8px 9px 6px", m: "-9px 0 -9px -6px" }} />
          ) : null}
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 650, lineHeight: 1.32, overflowWrap: "anywhere" }}>
              {item.bookId && item.kind ? (
                <MuiLink component={Link} href={`${base}/${item.kind}/${item.bookId}`} underline="hover" color="inherit">
                  {item.label}
                </MuiLink>
              ) : (
                item.label
              )}
            </Typography>
            {item.detail ? <Typography sx={{ fontSize: 13, lineHeight: 1.35, color: "text.secondary", overflowWrap: "anywhere" }}>{item.detail}</Typography> : null}
          </Box>
          {item.amount !== undefined ? (
            <Typography component="span" noWrap sx={{ ...figure, flexShrink: 0, fontSize: 15, lineHeight: 1.25 }}>
              <Amount value={Math.abs(item.amount)} />
            </Typography>
          ) : null}
        </Stack>
        {actions && check ? (
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap="4px" sx={{ mt: 0.5 }}>
            {mustFix ? null : (
              <Tip title={fine ? "Not fine, show it again" : "Mark fine"}>
                <Button variant="outlined" aria-label={fine ? "Not fine, show it again" : "Mark fine"} onClick={() => actions.save(check, [item], { fine: !fine })} startIcon={fine ? <UndoRounded /> : <CheckRounded />} sx={small}>
                  {fine ? "Not fine" : "Mark fine"}
                </Button>
              </Tip>
            )}
            <Button
              variant="outlined"
              startIcon={<ChatBubbleOutlineRounded />}
              onClick={() => {
                setText(note?.comment ?? "");
                setWriting(true);
              }}
              aria-label={note?.comment ? "Change comment" : "Comment"}
              sx={small}
            >
              Comment
            </Button>
            {single ? (
              <Box sx={{ display: "flex", ml: "auto", my: "-6px" }}>
                <EntryActions entry={single} />
              </Box>
            ) : null}
          </Stack>
        ) : null}
      </Box>
      {several ? <Several entries={several} /> : null}
      {writing && check ? (
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault();
            keep({});
          }}
          sx={{ pt: 1, pr: 0.5 }}
        >
          <TextField
            autoFocus
            fullWidth
            size="small"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.stopPropagation();
              setWriting(false);
            }}
            placeholder="Why is it so, or what is left to do"
            inputProps={{ "aria-label": "Comment", maxLength: 300 }}
          />
          <Stack direction="row" flexWrap="wrap" gap="4px" sx={{ mt: 0.75 }}>
            <Button type="submit" variant="contained" sx={small}>Save</Button>
            {fine || mustFix ? null : <Button variant="outlined" onClick={() => keep({ fine: true })} sx={small}>Save and mark fine</Button>}
            <Button onClick={() => setWriting(false)} sx={small}>Cancel</Button>
          </Stack>
        </Box>
      ) : note?.comment ? (
        <Typography sx={{ mt: 0.75, mr: 0.5, px: 1, py: 0.5, borderRadius: "9px", bgcolor: tokens.glow, fontSize: 13, lineHeight: 1.35, overflowWrap: "anywhere" }}>{note.comment}</Typography>
      ) : null}
    </Box>
  );
}

/** What a check found, each on a card; and under them what is done with all of them. */
export function CheckLines({ items, base, check, actions, max = MAX_ITEMS }: { items: CheckItem[]; base: string; check?: string; actions?: NoteActions; max?: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, max);
  const open = !!actions && !!check && items.length > 1 && !MUST_FIX.has(check) && items.some((item) => !isFine(actions.notes.get(noteId(check, item)), item));
  return (
    <>
      <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "4px" }}>
        {shown.map((item, index) => (
          <Line key={item.key ?? item.label + index} item={item} base={base} check={check} actions={actions} alone={items.length === 1} />
        ))}
      </Box>
      {items.length > max || open ? (
        <Stack direction="row" flexWrap="wrap" gap="4px" sx={{ mt: "4px", "& > *": { flex: "1 1 auto" } }}>
          {items.length > max ? (
            <Button onClick={() => setAll((value) => !value)} sx={{ ...small, bgcolor: "rgba(255,255,255,.6)" }}>
              {all ? "Show fewer" : `Show all ${items.length}`}
            </Button>
          ) : null}
          {open ? (
            <Button onClick={() => actions!.save(check!, items, { fine: true })} sx={{ ...small, bgcolor: "rgba(255,255,255,.6)" }}>
              Mark all fine
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </>
  );
}

/** Ticks every line of a check. */
export function TickAll({ finding, actions }: { finding: Finding; actions: NoteActions }) {
  if (MUST_FIX.has(finding.id)) return null;
  const ids = finding.items.map((item) => noteId(finding.id, item));
  const count = ids.filter((id) => actions.picked.has(id)).length;
  return (
    <Checkbox
      checked={count === ids.length}
      indeterminate={count > 0 && count < ids.length}
      onChange={() => actions.pick(ids, count < ids.length)}
      inputProps={{ "aria-label": `Select all: ${finding.title}` }}
      sx={{ p: "9px", m: "-8px -4px -9px -8px" }}
    />
  );
}
