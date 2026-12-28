"use client";

import { CheckRounded, ContentCopyRounded, CopyAll } from "@mui/icons-material";
import { Snackbar } from "@mui/material";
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
        aria-label={`Copy ${row.label}, ${row.value}`}
        onClick={() => {
          onCopy(row);
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        }}
        sx={{
          gap: 0.75,
          height: { xs: 34, md: 28 },
          px: 1,
          borderRadius: "10px",
          bgcolor: "rgba(255,255,255,.6)",
          minWidth: 0,
          maxWidth: "100%",
          "&:hover": { bgcolor: "#fff" },
          "& svg": { fontSize: 14, color: "text.secondary" },
        }}
      >
        <Typography sx={{ fontSize: { xs: 12, md: 11 }, color: "text.secondary", whiteSpace: "nowrap" }}>{row.label}</Typography>
        <Typography noWrap sx={{ fontSize: { xs: 13.5, md: 12.5 }, fontWeight: 600, minWidth: 0, fontVariantNumeric: "tabular-nums" }}>
          {row.value}
        </Typography>
        {done ? <CheckRounded color="success" /> : <ContentCopyRounded />}
      </ButtonBase>
    </Tip>
  );
}

/** What is known of a book beside its name and group: each is copied by itself, or all at once. */
export function BookDetailsBar({ details }: { details: BookDetail[] }) {
  const { copy, snackbar } = useCopy();
  // The top bar says these two already.
  const rows = details.filter((row) => row.label !== "Name" && row.label !== "Group");
  if (!rows.length) return null;
  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={0.5}
      sx={{
        // One line that can be pushed sideways; beside the months it may be two.
        flexWrap: { xs: "nowrap", lg: "wrap" },
        overflowX: { xs: "auto", lg: "visible" },
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
        "& > *": { flexShrink: 0 },
      }}
    >
      {rows.map((row) => (
        <DetailChip key={row.label} row={row} onCopy={(r) => copy(r.value, r.label)} />
      ))}
      <Tip title="Copy all details">
        <ButtonBase
          aria-label="Copy all details"
          onClick={() => copy(bookDetailsText(details), "All details")}
          sx={{ gap: 0.75, height: { xs: 34, md: 28 }, px: 1, borderRadius: "10px", fontSize: { xs: 13.5, md: 12.5 }, fontWeight: 600, whiteSpace: "nowrap", color: "text.secondary", "& svg": { fontSize: 15 }, "&:hover": { bgcolor: "rgba(255,255,255,.6)", color: "text.primary" } }}
        >
          <CopyAll />
          <Box component="span" sx={{ display: { lg: "none" } }}>Copy all</Box>
        </ButtonBase>
      </Tip>
      {snackbar}
    </Stack>
  );
}
