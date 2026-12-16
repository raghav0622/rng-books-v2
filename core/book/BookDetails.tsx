"use client";

import { ifscLabel, parseIfsc } from "@/core/utils/ifsc";
import { CheckRounded, ContentCopyRounded } from "@mui/icons-material";
import { Box, Button, IconButton, Snackbar, Stack, Tooltip, Typography } from "@mui/material";
import { useCallback, useState } from "react";
import { AccountBook } from "../account";
import { LedgerBook } from "../ledger";

export type BookDetail = { label: string; value: string; display?: string };

/** The details of a book worth copying (name, group, bank details, note), in reading order. */
export function bookDetails(book: AccountBook | LedgerBook, groupName?: string): BookDetail[] {
  const account = book.recordType === "account-book" ? (book as AccountBook) : null;
  const ifsc = parseIfsc(account?.ifscCode);
  const rows: (BookDetail | null)[] = [
    { label: "Name", value: book.name },
    groupName ? { label: "Group", value: groupName } : null,
    account?.accountNumber ? { label: "A/c no.", value: account.accountNumber } : null,
    ifsc ? { label: "IFSC", value: ifsc.code, display: ifscLabel(ifsc.code) } : null,
    ifsc?.bank ? { label: "Bank", value: ifsc.bank } : null,
    ifsc?.valid ? { label: "Branch code", value: ifsc.branchCode } : null,
    book.description ? { label: "Note", value: book.description } : null,
  ];
  return rows.filter((row): row is BookDetail => !!row);
}

/** All details as plain lines, ready to paste into a message or a form. */
export function bookDetailsText(details: BookDetail[]) {
  return details.map((row) => `${row.label}: ${row.value}`).join("\n");
}

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers or no permission: fall back to a hidden text area.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

/** copy(text, what) puts text on the clipboard and shows a short "copied" note. */
export function useCopy() {
  const [message, setMessage] = useState<string | null>(null);
  const copy = useCallback(async (text: string, what: string) => {
    const ok = await writeClipboard(text);
    setMessage(ok ? `${what} copied` : "Could not copy");
  }, []);
  const snackbar = (
    <Snackbar
      open={!!message}
      message={message}
      autoHideDuration={1800}
      onClose={() => setMessage(null)}
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
    />
  );
  return { copy, snackbar };
}

/** One detail with its own copy button. */
function DetailChip({ row, onCopy }: { row: BookDetail; onCopy: (row: BookDetail) => void }) {
  const [done, setDone] = useState(false);
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.5}
      sx={{
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        pl: 1,
        pr: 0.25,
        py: 0.125,
        bgcolor: "#fff",
        minWidth: 0,
        maxWidth: "100%",
      }}
    >
      <Typography sx={{ fontSize: 11, color: "text.secondary", whiteSpace: "nowrap" }}>{row.label}</Typography>
      <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600, minWidth: 0, fontVariantNumeric: "tabular-nums" }}>
        {row.display ?? row.value}
      </Typography>
      <Tooltip title={`Copy ${row.label}`}>
        <IconButton
          size="small"
          aria-label={`Copy ${row.label}`}
          onClick={() => {
            onCopy(row);
            setDone(true);
            window.setTimeout(() => setDone(false), 1500);
          }}
          sx={{ width: 24, height: 24, "& svg": { fontSize: 14 } }}
        >
          {done ? <CheckRounded color="success" /> : <ContentCopyRounded />}
        </IconButton>
      </Tooltip>
    </Stack>
  );
}

/** Row of a book's details under its header: copy one, or copy all at once. */
export function BookDetailsBar({ details }: { details: BookDetail[] }) {
  const { copy, snackbar } = useCopy();
  // The name alone is already in the header; show the bar only when there is more.
  if (details.length <= 1) return null;
  return (
    <Box sx={{ maxWidth: 1536, mx: "auto", mt: 1 }}>
      <Stack
        direction="row"
        alignItems="center"
        gap={0.75}
        sx={{
          flexWrap: { xs: "nowrap", sm: "wrap" },
          overflowX: { xs: "auto", sm: "visible" },
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
          "& > *": { flexShrink: 0 },
        }}
      >
        {details
          .filter((row) => row.label !== "Name")
          .map((row) => (
            <DetailChip key={row.label} row={row} onCopy={(r) => copy(r.value, r.label)} />
          ))}
        <Button
          size="small"
          startIcon={<ContentCopyRounded sx={{ fontSize: "15px !important" }} />}
          onClick={() => copy(bookDetailsText(details), "All details")}
          sx={{ fontSize: 12, color: "text.secondary", whiteSpace: "nowrap" }}
        >
          Copy all
        </Button>
      </Stack>
      {snackbar}
    </Box>
  );
}
