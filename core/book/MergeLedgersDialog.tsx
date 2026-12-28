"use client";

import { ShortcutIconButton } from "@/components";
import { APIError } from "@/rng-resource";
import { MergeType } from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { CloseButton, Dialog, Stack, Typography } from "@/components/ui";
import { useRouter } from "@/core/navigation/useRouter";
import { useState } from "react";
import { LedgerBook, useLedgersList } from "../ledger";
import { useFYWatch } from "../state";
import { useMergeLedgers } from "./mergeLedgers";

export function MergeLedgersButton({ ledger }: { ledger: LedgerBook }) {
  const fy = useFYWatch();
  const router = useRouter();
  const { ledgers } = useLedgersList();
  const { merge } = useMergeLedgers();
  const choices = ledgers.filter(
    (item) => item.id !== ledger.id && !item.locked
  );

  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<LedgerBook | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (fy.locked || ledger.locked) {
    return null;
  }

  const close = () => {
    setOpen(false);
    setTarget(null);
    setError(null);
  };

  const apply = () => {
    if (!target) {
      return;
    }
    try {
      merge(ledger, target);
      router.push("/company/" + fy.id + "/ledger/" + target.id);
      close();
    } catch (err) {
      setError(
        err instanceof APIError
          ? err.message
          : "These ledgers could not be merged."
      );
    }
  };

  return (
    <>
      <ShortcutIconButton
        title="Merge into another ledger"
        color="info"
        size="small"
        onClick={() => setOpen(true)}
      >
        <MergeType fontSize="inherit" />
      </ShortcutIconButton>
      <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
        <DialogTitle>
          Merge ledger
          <CloseButton onClick={close} />
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              Move every entry from <strong>{ledger.name}</strong> into another
              ledger. Transfers between the two are removed.{" "}
              {ledger.name} is deleted after the merge. This saves immediately.
            </Typography>
            {error ? <Alert severity="warning">{error}</Alert> : null}
            <Autocomplete
              options={choices}
              value={target}
              onChange={(_, value) => setTarget(value)}
              getOptionLabel={(option) => option.name}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Merge into"
                  size="small"
                  autoFocus
                />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            variant="contained"
            disabled={!target}
            onClick={apply}
          >
            Merge
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
