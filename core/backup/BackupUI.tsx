"use client";

import { APIError } from "@/rng-resource";
import { CloudDownloadOutlined, SettingsBackupRestore } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Snackbar,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import FileSaver from "file-saver";
import { useRef, useState } from "react";
import { Company } from "../company/_schema";
import { useCompanyBackup, useRestoreBackup } from "./_api";
import { Backup, backupCounts, parseBackup } from "./format";

const message = (error: unknown, fallback: string) =>
  error instanceof APIError ? error.message : fallback;

/** Download every year of a company as one file. */
export function BackupButton({ company }: { company: Company }) {
  const backup = useCompanyBackup();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    try {
      const { text, company: saved } = await backup(company.id, setNote);
      const safeName = saved.name.replace(/[\\/:*?"<>|]/g, " ").trim();
      FileSaver.saveAs(
        new Blob([text], { type: "application/json" }),
        `${safeName} - backup - ${dayjs().format("YYYY-MM-DD")}.json`
      );
      setNote("Backup downloaded. Keep the file somewhere safe.");
    } catch (error) {
      setNote(message(error, "The backup could not be made. Check the connection and try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Tooltip title="Download backup (all years)">
        <span>
          <IconButton
            size="small"
            aria-label="Download backup"
            disabled={busy || !company.fy?.length}
            onClick={run}
            sx={{ border: 1, borderColor: "divider" }}
          >
            <CloudDownloadOutlined fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Snackbar
        open={!!note}
        autoHideDuration={busy ? null : 5000}
        onClose={(_, reason) => reason !== "clickaway" && setNote(null)}
        message={note}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </>
  );
}

/** Pick a backup file and bring it back as a new company. */
export function RestoreButton() {
  const restore = useRestoreBackup();
  const inputRef = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const pick = async (file?: File) => {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    if (!file) {
      return;
    }
    setError(null);
    setDone(null);
    setBackup(null);
    try {
      setBackup(parseBackup(await file.text()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "This file could not be read.");
    }
    setOpen(true);
  };

  const run = async () => {
    if (!backup) {
      return;
    }
    setError(null);
    setStep("Starting");
    try {
      const company = await restore(backup, setStep);
      setDone(company.name);
    } catch (err) {
      setError(
        message(err, "The backup could not be restored. Nothing was added; check the connection and try again.")
      );
    } finally {
      setStep(null);
    }
  };

  const counts = backup ? backupCounts(backup) : null;

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => pick(event.target.files?.[0])}
      />
      <Button
        size="small"
        variant="outlined"
        startIcon={<SettingsBackupRestore />}
        onClick={() => inputRef.current?.click()}
      >
        Restore backup
      </Button>
      <Dialog open={open} onClose={step ? undefined : () => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Restore backup</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            {backup && counts ? (
              <Box sx={{ p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
                <Typography sx={{ fontWeight: 800 }}>{backup.company.name}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {counts.years} {counts.years === 1 ? "year" : "years"} · {counts.books} books ·{" "}
                  {counts.entries.toLocaleString("en-IN")} entries
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Backup of {dayjs(backup.exportedAt).format("DD MMM YYYY, hh:mm A")}
                </Typography>
              </Box>
            ) : null}
            {backup && !done ? (
              <Typography variant="body2" color="text.secondary">
                It is added as a new company. Companies you already have are not changed.
                Bill photos are not part of a backup.
              </Typography>
            ) : null}
            {step ? (
              <Box>
                <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 600 }}>
                  {step}…
                </Typography>
                <LinearProgress />
              </Box>
            ) : null}
            {error ? <Alert severity="error">{error}</Alert> : null}
            {done ? <Alert severity="success">Restored as {done}.</Alert> : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" disabled={!!step} onClick={() => setOpen(false)}>
            {done || !backup ? "Close" : "Cancel"}
          </Button>
          {backup && !done ? (
            <Button variant="contained" disabled={!!step} onClick={run}>
              Restore
            </Button>
          ) : null}
        </DialogActions>
      </Dialog>
    </>
  );
}
