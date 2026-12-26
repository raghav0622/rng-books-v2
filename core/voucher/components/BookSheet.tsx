"use client";

import { useCreateAccountModal } from "@/core/account/components/CreateAccountModal";
import { rowMatches } from "@/core/keyboard/ListFilter";
import { useCreateLedgerModal } from "@/core/ledger/components/CreateLedgerModal";
import { useFYWatch } from "@/core/state";
import { Add, Check, Close, Search } from "@mui/icons-material";
import { Box, Button, ButtonBase, Dialog, IconButton, InputBase, Stack, Typography } from "@mui/material";
import { ReactNode, useEffect, useRef, useState } from "react";
import type { EntryBook } from "./useEntryForm";

type NewBook = { kind: "ledger" | "account"; name: string; onCreated: (book: EntryBook) => void };

/** The form for a book that is not there yet; it opens as soon as it is asked for. */
function NewLedger({ name, onCreated }: Omit<NewBook, "kind">) {
  const { open, content } = useCreateLedgerModal({ name, onCreated });
  const start = useRef(open);
  useEffect(() => start.current(), []);
  return <>{content}</>;
}
function NewAccount({ name, onCreated }: Omit<NewBook, "kind">) {
  const { open, content } = useCreateAccountModal({ name, onCreated });
  const start = useRef(open);
  useEffect(() => start.current(), []);
  return <>{content}</>;
}

/**
 * Pick a book on a phone: the usual ones first, then all of them A to Z with a
 * search box. A book that is missing can be made here, without leaving the entry.
 */
export function BookSheet({
  title,
  books,
  usual = [],
  usualLabel,
  chosenId,
  onPick,
  onClose,
}: {
  title: string;
  books: EntryBook[];
  usual?: EntryBook[];
  usualLabel?: string;
  chosenId?: string;
  onPick: (book: EntryBook) => void;
  onClose: () => void;
}) {
  const fy = useFYWatch();
  const [text, setText] = useState("");
  const [making, setMaking] = useState<{ kind: NewBook["kind"]; key: number } | null>(null);
  const groupName = (book: EntryBook) => fy.groups?.find((group) => group.id === book.group)?.name;
  const found = books.filter((book) => rowMatches(text, book.name, groupName(book)));
  const sections = [
    { label: usualLabel ?? "Used often", rows: text.trim() ? [] : usual },
    { label: "Accounts", rows: found.filter((book) => book.recordType === "account-book") },
    { label: "Ledgers", rows: found.filter((book) => book.recordType !== "account-book") },
  ].filter((section) => section.rows.length);
  const make = (kind: NewBook["kind"]) => setMaking((prev) => ({ kind, key: (prev?.key ?? 0) + 1 }));
  const New = making?.kind === "account" ? NewAccount : NewLedger;

  const row = (book: EntryBook, group?: ReactNode) => (
    <ButtonBase
      key={book.id}
      onClick={() => onPick(book)}
      sx={{ width: "100%", minHeight: 48, px: 1.75, py: 0.75, gap: 1.25, justifyContent: "flex-start", textAlign: "left", borderBottom: "1px solid #F0F0F1" }}
    >
      <Typography sx={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: 600, lineHeight: 1.25 }}>{book.name}</Typography>
      {group ? (
        <Typography noWrap sx={{ maxWidth: "42%", fontSize: 13, color: "text.secondary" }}>
          {group}
        </Typography>
      ) : null}
      {book.id === chosenId ? <Check sx={{ fontSize: 20 }} /> : null}
    </ButtonBase>
  );

  return (
    // The search box waits for a tap: the keyboard would hide half of the list.
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" TransitionProps={{}} PaperProps={{ sx: { height: { xs: "100%", sm: 560 } } }}>
      <Stack direction="row" alignItems="center" sx={{ pl: 1.75, pr: 0.75, pt: 1 }}>
        <Typography component="h2" sx={{ flex: 1, fontSize: 17, fontWeight: 800, letterSpacing: -0.3 }}>
          {title}
        </Typography>
        <IconButton aria-label="Close" onClick={onClose}>
          <Close />
        </IconButton>
      </Stack>
      <Stack
        direction="row"
        alignItems="center"
        gap={1}
        sx={{ mx: 1.75, mt: 0.5, mb: 1.25, px: 1.5, height: 46, flexShrink: 0, border: 1, borderColor: "divider", borderRadius: 3, "&:focus-within": { borderColor: "primary.main" } }}
      >
        <Search sx={{ fontSize: 20, color: "text.secondary" }} />
        <InputBase
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (text.trim() && found[0]) onPick(found[0]);
          }}
          placeholder="Search by name or group"
          inputProps={{ "aria-label": "Search books", enterKeyHint: "search", autoCorrect: "off" }}
          sx={{ flex: 1 }}
        />
        {text ? (
          <IconButton aria-label="Clear search" size="small" onClick={() => setText("")} sx={{ mr: -0.75 }}>
            <Close sx={{ fontSize: 20 }} />
          </IconButton>
        ) : null}
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", borderTop: 1, borderColor: "divider" }}>
        {sections.map((section, index) => (
          <Box key={section.label} component="section" aria-label={section.label}>
            <Typography
              sx={{ position: "sticky", top: 0, zIndex: 1, px: 1.75, py: 0.75, fontSize: 13, fontWeight: 700, color: "text.secondary", bgcolor: "#F6F6F7" }}
            >
              {section.label}
            </Typography>
            {section.rows.map((book) => row(book, usual.length && index === 0 && !text.trim() ? undefined : groupName(book)))}
          </Box>
        ))}
        {found.length ? null : (
          <Typography sx={{ px: 1.75, pt: 2.5, color: "text.secondary" }}>
            {text.trim() ? `No book called “${text.trim()}”. Make it here:` : "No books yet. Make the first one here:"}
          </Typography>
        )}
        <Stack direction="row" gap={1} sx={{ p: 1.75 }}>
          <Button variant="outlined" startIcon={<Add />} onClick={() => make("ledger")} sx={{ flex: 1, height: 44 }}>
            New ledger
          </Button>
          <Button variant="outlined" startIcon={<Add />} onClick={() => make("account")} sx={{ flex: 1, height: 44 }}>
            New account
          </Button>
        </Stack>
      </Box>
      {making ? <New key={making.key} name={found.length ? "" : text.trim()} onCreated={onPick} /> : null}
    </Dialog>
  );
}
