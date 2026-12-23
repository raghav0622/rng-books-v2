"use client";

import { formatShortcut } from "@/components/formatShortcut";
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { Close } from "@mui/icons-material";

type Row = [keys: string[], what: string];

/** Every shortcut, grouped the way they are used. Shared with the docs page. */
export const SHORTCUT_GROUPS: { title: string; note?: string; rows: Row[] }[] = [
  {
    title: "Anywhere in a company",
    rows: [
      [["N"], "New entry (the open book is chosen)"],
      [["ctrl+k"], "Search, or type “rent 45000” to post it"],
      [["/"], "Filter this list (search where there is no list)"],
      [["?"], "This list of shortcuts"],
      [["shift+1", "…", "shift+8"], "Statements, Accounts, Ledgers, Groups, Entries, Monthly, Parties, Check books"],
      [["shift+a", "shift+l", "shift+g"], "New account, ledger, group"],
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
      [["ctrl+Enter"], "Save from any box"],
      [["5", "5/4", "T"], "Date: the 5th, 5 April, today"],
      [["↑", "↓"], "Date: a day later or earlier (also + and −)"],
      [["1250*12"], "Amount: sums are worked out"],
      [["D", "C"], "Type: DR or CR (also − and +)"],
      [["shift+↑", "shift+↓"], "In the amount box: CR or DR"],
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
      [["B"], "Bills"],
      [["R"], "Repeat every month"],
      [["H"], "History of edits"],
      [["Space"], "Tick it for Edit selected"],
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

export function Key({ children }: { children: string }) {
  const label = /[+]/.test(children) && children.length > 1 ? formatShortcut(children) : children;
  return (
    <Box
      component="kbd"
      sx={{
        fontFamily: "inherit",
        fontSize: 12,
        fontWeight: 700,
        minWidth: 22,
        textAlign: "center",
        px: 0.75,
        py: 0.2,
        border: "1px solid #D4D4D8",
        borderBottomWidth: 2,
        borderRadius: 1,
        bgcolor: "#fff",
        color: "#27272A",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </Box>
  );
}

export function ShortcutTable({ rows }: { rows: Row[] }) {
  return (
    <Box>
      {rows.map(([keys, what]) => (
        <Stack
          key={what}
          direction="row"
          alignItems="center"
          spacing={1.5}
          sx={{ py: 0.6, "& + &": { borderTop: "1px solid #F4F4F5" } }}
        >
          <Stack direction="row" spacing={0.5} sx={{ width: 150, flexShrink: 0, flexWrap: "wrap", rowGap: 0.5 }}>
            {keys.map((key) => (key === "…" ? <span key={key}>…</span> : <Key key={key}>{key}</Key>))}
          </Stack>
          <Typography variant="body2">{what}</Typography>
        </Stack>
      ))}
    </Box>
  );
}

export function ShortcutsHelp({ onClose, bookPage }: { onClose: () => void; bookPage: boolean }) {
  const groups = bookPage ? [SHORTCUT_GROUPS[3], ...SHORTCUT_GROUPS.slice(0, 3)] : SHORTCUT_GROUPS;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle sx={{ pr: 7 }}>
        Keyboard shortcuts
        <Tooltip title="Close (Esc)">
          <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 16, top: 12 }}>
            <Close />
          </IconButton>
        </Tooltip>
      </DialogTitle>
      <DialogContent>
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          {groups.map((group) => (
            <Box key={group.title}>
              <Typography sx={{ fontWeight: 800, fontSize: 14, mb: 0.5 }}>{group.title}</Typography>
              <ShortcutTable rows={group.rows} />
            </Box>
          ))}
        </Box>
      </DialogContent>
    </Dialog>
  );
}
