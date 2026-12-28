"use client";

import { CheckRounded, ContentCopyRounded } from "@mui/icons-material";
import { Button, Snackbar } from "@mui/material";
import { Box, ButtonBase, Stack, Tip, Typography } from "@/components/ui";
import { useCallback, useState } from "react";
import { BookDetail, bookDetailsText } from "./bookInfo";

export { bookDetails, bookDetailsText } from "./bookInfo";
export type { BookDetail } from "./bookInfo";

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

/** One detail; a press anywhere on it copies it. */
function DetailChip({ row, onCopy }: { row: BookDetail; onCopy: (row: BookDetail) => void }) {
  const [done, setDone] = useState(false);
  return (
    <Tip title={`Copy ${row.label}`}>
      <ButtonBase
        aria-label={`Copy ${row.label}, ${row.display ?? row.value}`}
        onClick={() => {
          onCopy(row);
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        }}
        sx={{
          gap: 0.75,
          height: { xs: 34, md: 28 },
          px: 1,
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "#fff",
          minWidth: 0,
          maxWidth: "100%",
          "&:hover": { borderColor: "#A69D8F" },
          "& svg": { fontSize: 14, color: "text.secondary" },
        }}
      >
        <Typography sx={{ fontSize: { xs: 12, md: 11 }, color: "text.secondary", whiteSpace: "nowrap" }}>{row.label}</Typography>
        <Typography noWrap sx={{ fontSize: { xs: 13.5, md: 12.5 }, fontWeight: 600, minWidth: 0, fontVariantNumeric: "tabular-nums" }}>
          {row.display ?? row.value}
        </Typography>
        {done ? <CheckRounded color="success" /> : <ContentCopyRounded />}
      </ButtonBase>
    </Tip>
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
