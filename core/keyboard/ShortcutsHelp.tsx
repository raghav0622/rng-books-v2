"use client";

import { formatShortcut } from "@/components/formatShortcut";
import { DialogContent, DialogTitle } from "@mui/material";
import { Box, CloseButton, Dialog, Kbd, Stack, Typography } from "@/components/ui";
import { useMemo } from "react";
import { masonry } from "../book/masonry";
import { Block, BlockTitle } from "../group/Block";
import { useRoom } from "../group/Wall";
import { trayLine } from "../theme/theme";

type Row = [keys: string[], what: string];
type Group = { title: string; rows: Row[] };

/** Every shortcut, grouped the way they are used. Shared with the docs page. */
const SHORTCUT_GROUPS: Group[] = [
  {
    title: "Anywhere in a company",
    rows: [
      [["N"], "New entry (the open book is chosen)"],
      [["shift+n"], "Many entries in one go (of the open book only)"],
      [["ctrl+k"], "Search, or type “rent 45000” to post it"],
      [["/"], "Filter this list (search where there is no list)"],
      [["?"], "This list of shortcuts"],
      [["shift+1", "…", "shift+8"], "Statements, Accounts, Ledgers, Groups, Entries, Monthly, Check books, Calculators"],
      [["shift+a", "shift+l", "shift+g"], "New account, ledger, group"],
      [["shift+b"], "Create many accounts with opening balances"],
      [["shift+m"], "Create many ledgers in one group"],
      [["shift+p"], "Report (PDF or Excel)"],
      [["shift+click"], "On a book in a list: open the book, not its preview"],
      [["ctrl+q"], "Back to companies"],
    ],
  },
  {
    title: "In the entry form",
    rows: [
      [["Enter"], "Next box (in Narration: save)"],
      [["shift+Enter"], "One box back"],
      [["ctrl+Enter"], "Save from any box"],
      [["C", "D"], "CR or DR, in the amount too"],
      [["1250*12"], "Amount: sums are worked out"],
      [["F2"], "To the date, and Enter back again"],
      [["↑", "↓"], "Date: a day later or earlier"],
      [["5", "5/4", "T"], "Date: the 5th, 5 April, today"],
      [["alt+c"], "In a book's box: make the ledger that is missing"],
      [["Esc"], "Close"],
    ],
  },
  {
    title: "In a list of entries",
    rows: [
      [["↑", "↓"], "Move between entries (also J and K)"],
      [["Enter"], "Edit the entry"],
      [["Delete"], "Delete it (Undo for 8 seconds)"],
      [["C"], "Copy entry"],
      [["B"], "Attachments"],
      [["R"], "Repeat every month or year"],
      [["H"], "History of edits"],
      [["Space"], "Tick it, to edit or delete several"],
      [["M"], "Its ⋮ menu"],
    ],
  },
  {
    title: "On a book",
    rows: [
      [["[", "]"], "Previous or next book"],
      [["shift+t"], "New entry in this book"],
    ],
  },
];

const Key = ({ children }: { children: string }) => <Kbd big>{/[+]/.test(children) && children.length > 1 ? formatShortcut(children) : children}</Kbd>;

const HEIGHT = { line: 36, title: 36 };
const tall = (group: Group) => HEIGHT.title + group.rows.reduce((sum, [keys, what]) => sum + HEIGHT.line + (what.length > 44 || keys.length > 2 ? 18 : 0), 0);
const GAP = 6;

/** The shortcuts of each place in a block, with those of the open page first. */
export function ShortcutBlocks({ bookPage, columns = 3 }: { bookPage?: boolean; /** So many beside each other at the most. */ columns?: number }) {
  const { ref, width } = useRoom();
  const shared = useMemo(() => {
    const groups = bookPage ? [SHORTCUT_GROUPS[3], ...SHORTCUT_GROUPS.slice(0, 3)] : SHORTCUT_GROUPS;
    return masonry(groups, Math.max(1, Math.min(columns, Math.floor((width + GAP) / (340 + GAP)))), (group) => tall(group) + GAP);
  }, [bookPage, columns, width]);
  return (
    <Box ref={ref} sx={{ display: "flex", gap: `${GAP}px` }}>
      {width ? shared.map((groups, index) => (
        <Box key={index} sx={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: `${GAP}px`, "&& > *": { flex: "0 0 auto" }, ...(columns > 2 ? { "&& > :last-child": { flexGrow: 1 } } : null) }}>
          {groups.map((group) => (
            <Block key={group.title} aria-label={group.title}>
              <BlockTitle>{group.title}</BlockTitle>
              <Box sx={{ flex: 1, display: "flex", flexDirection: "column", gap: "3px", "& > *": { flex: "1 0 auto" } }}>
                {group.rows.map(([keys, what]) => (
                  <Stack key={what} direction="row" alignItems="center" gap={1.25} sx={{ ...trayLine, minHeight: HEIGHT.line - 3, px: 0.75, py: 0.5 }}>
                    <Stack direction="row" flexWrap="wrap" alignItems="center" gap="3px" sx={{ width: 124, flexShrink: 0 }}>
                      {keys.map((key) => (key === "…" ? <span key={key}>…</span> : <Key key={key}>{key}</Key>))}
                    </Stack>
                    <Typography sx={{ minWidth: 0, fontSize: 14, lineHeight: 1.3 }}>{what}</Typography>
                  </Stack>
                ))}
              </Box>
            </Block>
          ))}
        </Box>
      )) : null}
    </Box>
  );
}

export function ShortcutsHelp({ onClose, bookPage }: { onClose: () => void; bookPage: boolean }) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>
        Keyboard shortcuts
        <CloseButton tip="Close (Esc)" onClick={onClose} />
      </DialogTitle>
      <DialogContent>
        <ShortcutBlocks bookPage={bookPage} columns={2} />
      </DialogContent>
    </Dialog>
  );
}
