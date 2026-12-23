"use client";

import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { ReactNode, useCallback, useMemo, useState } from "react";
import { Group } from "../group";
import { useFYWatch } from "../state";
import { alphabetical } from "../utils/sortOrder";
import { useYearContext } from "../year/context";
import { parseBookNames } from "./manyBooks";

/** Ledgers (or accounts) by the dozen: pick a group, paste the names, one per line. */
export function useManyBooksDialog(): { open: (groupId?: string) => void; content: ReactNode } {
  const [state, setState] = useState<{ groupId: string | null; key: number } | null>(null);
  const open = useCallback(
    (groupId?: string) => setState((prev) => ({ groupId: groupId ?? null, key: (prev?.key ?? 0) + 1 })),
    []
  );
  const content = state ? (
    <ManyBooksDialog key={state.key} initialGroup={state.groupId} onClose={() => setState(null)} />
  ) : null;
  return { open, content };
}

function ManyBooksDialog({ initialGroup, onClose }: { initialGroup: string | null; onClose: () => void }) {
  const fy = useFYWatch();
  const { mutate } = useYearContext();
  const groups = useMemo(
    () => alphabetical(fy.groups.filter((g) => g.recordType === "group")) as Group[],
    [fy.groups]
  );
  const [group, setGroup] = useState<Group | null>(groups.find((g) => g.id === initialGroup) ?? null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isAccount = group?.type === "Account";
  const existing = (isAccount ? fy.accounts : fy.ledgers).map((b) => b.name);
  const { names, skipped } = parseBookNames(text, existing);
  const word = isAccount ? "account" : "ledger";

  const create = async () => {
    if (!group || names.length === 0) return;
    setBusy(true);
    setError("");
    try {
      await mutate((draft) => {
        names.forEach((name) =>
          isAccount ? draft.createAccount({ name, group: group.id }) : draft.createLedger({ name, group: group.id })
        );
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create them. Try again.");
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Create many books</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Autocomplete
            options={groups}
            value={group}
            onChange={(_, value) => setGroup(value)}
            getOptionLabel={(option) => option.name}
            groupBy={(option) => (option.type === "Account" ? "Accounts (Balance Sheet)" : "Ledgers (Capital A/c)")}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderInput={(params) => <TextField {...params} label="Group" autoFocus={!initialGroup} />}
          />
          <TextField
            label="Names, one per line"
            placeholder={"Sharma Traders\nGupta & Sons\nOffice rent"}
            multiline
            minRows={6}
            maxRows={14}
            value={text}
            autoFocus={!!initialGroup}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                void create();
              }
            }}
            helperText={<>Paste a column from Excel too.<KeyboardOnly> Ctrl + Enter creates them.</KeyboardOnly></>}
          />
          {skipped.length > 0 ? (
            <Typography variant="body2" color="text.secondary">
              Left out: {skipped.map((s) => `${s.name} (${s.why === "exists" ? "already a " + word : "twice in the list"})`).join(", ")}
            </Typography>
          ) : null}
          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy} color="inherit">
          Cancel
        </Button>
        <Button variant="contained" onClick={() => void create()} disabled={busy || !group || names.length === 0}>
          {busy
            ? "Creating…"
            : names.length === 0
              ? "Create"
              : `Create ${names.length} ${word}${names.length === 1 ? "" : "s"}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
