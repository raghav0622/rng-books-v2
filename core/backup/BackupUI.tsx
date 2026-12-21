"use client";

import { APIError } from "@/rng-resource";
import { CloudDownloadOutlined, History, SettingsBackupRestore } from "@mui/icons-material";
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
import { useEffect, useRef, useState } from "react";
import { Company } from "../company/_schema";
import { useCompanyBackup, useRestoreBackup } from "./_api";
import { AUTO_BACKUP_KEEP, CloudBackup, useAutoBackup } from "./autoBackup";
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

/** Weekly copies in the cloud: runs quietly on the companies page, one company at a time. */
export function AutoBackupRunner({ companies }: { companies: Company[] }) {
  const { runIfDue } = useAutoBackup();
  // The backup function is new on every render; the timer should not restart for that.
  const run = useRef(runIfDue);
  run.current = runIfDue;
  const ids = companies.filter((company) => company.fy?.length).map((company) => company.id).join(",");
  useEffect(() => {
    if (!ids || typeof navigator === "undefined" || !navigator.onLine) return;
    let live = true;
    // Wait until the page has settled so the backup reads do not slow it down.
    const timer = window.setTimeout(async () => {
      for (const id of ids.split(",")) {
        if (!live) return;
        await run.current(id).catch(() => undefined);
      }
    }, 5000);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [ids]);
  return null;
}

/** The weekly cloud copies of one company, to download or make one now. */
export function CloudBackupsButton({ company }: { company: Company }) {
  const { list, runIfDue } = useAutoBackup();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CloudBackup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      setItems(await list(company.id));
    } catch {
      setItems([]);
      setError("The saved copies could not be read.");
    }
  };

  const openOne = async (item: CloudBackup) => {
    try {
      window.open(await item.url(), "_blank", "noopener");
    } catch {
      setError("This copy could not be opened.");
    }
  };

  return (
    <>
      <Tooltip title="Weekly cloud backups">
        <span>
          <IconButton
            size="small"
            aria-label="Weekly cloud backups"
            disabled={!company.fy?.length}
            onClick={() => {
              setOpen(true);
              void load();
            }}
            sx={{ border: 1, borderColor: "divider" }}
          >
            <History fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Weekly backups · {company.name}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            A copy of every year is saved once a week when you open the app, and the last {AUTO_BACKUP_KEEP} are kept.
            Restore one with Restore backup on the companies page.
          </Typography>
          {items === null ? (
            <LinearProgress />
          ) : items.length ? (
            <Stack>
              {items.map((item) => (
                <Stack key={item.name} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5, "& + &": { borderTop: 1, borderColor: "divider" } }}>
                  <Typography sx={{ fontWeight: 600 }}>{dayjs(item.name.replace(".json", "")).format("DD MMM YYYY")}</Typography>
                  <Button size="small" onClick={() => openOne(item)}>
                    Open file
                  </Button>
                </Stack>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2">No cloud copy yet.</Typography>
          )}
          {error ? (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setOpen(false)}>
            Close
          </Button>
          <Button
            variant="contained"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await runIfDue(company.id, true);
                await load();
              } catch {
                setError("The backup could not be saved. Check the connection and try again.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Saving…" : "Back up now"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
