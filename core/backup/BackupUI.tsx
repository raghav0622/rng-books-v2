"use client";

import { APIError } from "@/rng-resource";
import { CloudDownloadOutlined, History, SettingsBackupRestore } from "@mui/icons-material";
import {
  Alert,
  Button,
  ButtonProps,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Snackbar,
} from "@mui/material";
import { Box, CloseButton, Dialog, IconButton, Stack, Tip, Typography } from "@/components/ui";
import { framed, tokens, tray, trayLine } from "@/core/theme/theme";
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
      <Tip title="Download backup (all years)">
        <span>
          <IconButton
            size="small"
            aria-label="Download backup"
            disabled={busy || !company.fy?.length}
            onClick={run}
            sx={framed}
          >
            <CloudDownloadOutlined fontSize="small" />
          </IconButton>
        </span>
      </Tip>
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

/** Shows what is in a backup, then brings it back as a new company. */
function RestoreDialog({ backup, error: readError, onClose }: { backup: Backup | null; error?: string | null; onClose: () => void }) {
  const restore = useRestoreBackup();
  const [step, setStep] = useState<string | null>(null);
  const [failed, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const error = failed ?? readError;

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
      <Dialog open onClose={step ? undefined : onClose} fullWidth maxWidth="xs">
        <DialogTitle>
          Restore backup
          <CloseButton disabled={!!step} onClick={onClose} />
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            {backup && counts ? (
              <Box sx={{ px: 1.5, py: 1.25, borderRadius: "16px", bgcolor: tokens.soft }}>
                <Typography sx={{ fontWeight: 700 }}>{backup.company.name}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {counts.years} {counts.years === 1 ? "year" : "years"} · {counts.books} books ·{" "}
                  {counts.entries.toLocaleString("en-IN")} {counts.entries === 1 ? "entry" : "entries"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Backup of {dayjs(backup.exportedAt).format("DD MMM YYYY, hh:mm A")}
                </Typography>
              </Box>
            ) : null}
            {backup && !done ? (
              <Typography variant="body2" color="text.secondary">
                It is added as a new company. Companies you already have are not changed.
                Attachments are not part of a backup.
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
        {backup && !done ? (
          <DialogActions>
            <Button variant="contained" disabled={!!step} onClick={run}>
              Restore
            </Button>
          </DialogActions>
        ) : null}
      </Dialog>
  );
}

/** Pick a downloaded backup file and bring it back as a new company. */
export function RestoreButton({ label = "Restore backup", sx }: { label?: string; sx?: ButtonProps["sx"] }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<{ backup: Backup | null; error?: string } | null>(null);

  const pick = async (file?: File) => {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    if (!file) {
      return;
    }
    try {
      setPicked({ backup: parseBackup(await file.text()) });
    } catch (err) {
      setPicked({ backup: null, error: err instanceof Error ? err.message : "This file could not be read." });
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => pick(event.target.files?.[0])}
      />
      <Button size="small" variant="outlined" startIcon={<SettingsBackupRestore />} onClick={() => inputRef.current?.click()} sx={sx}>
        {label}
      </Button>
      {picked ? <RestoreDialog backup={picked.backup} error={picked.error} onClose={() => setPicked(null)} /> : null}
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
  const { list, read, runIfDue } = useAutoBackup();
  const [open, setOpen] = useState(false);
  // Null until the list is read: only then is it known whether today has a copy to replace.
  const [items, setItems] = useState<CloudBackup[] | null>(null);
  const [replacing, setReplacing] = useState(false);
  const todays = items?.find((item) => item.name === `${new Date().toISOString().slice(0, 10)}.json`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      setItems(await list(company.id));
    } catch {
      setError("The saved copies could not be read. Check the connection and try again.");
    }
  };

  const [restoring, setRestoring] = useState<Backup | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const restoreOne = async (item: CloudBackup) => {
    setReading(item.name);
    setError(null);
    try {
      setRestoring(parseBackup(await read(item)));
    } catch {
      setError("This copy could not be read. Download it, then use Upload backup file.");
    } finally {
      setReading(null);
    }
  };

  return (
    <>
      <Tip title="Backups: restore, upload or save">
        <span>
          <IconButton
            size="small"
            aria-label="Backups"
            disabled={!company.fy?.length}
            onClick={() => {
              setOpen(true);
              void load();
            }}
            sx={framed}
          >
            <History fontSize="small" />
          </IconButton>
        </span>
      </Tip>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>
          Backups
          <Typography variant="body2" color="text.secondary" noWrap>{company.name}</Typography>
          <CloseButton onClick={() => setOpen(false)} />
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            A copy of every year is saved once a week when you open the app, and the last {AUTO_BACKUP_KEEP} are kept.
            Restore adds a copy as a new company; nothing you have now is changed. To bring only some entries back into a
            year, open the year, then Check books, then Get entries back.
          </Typography>
          {items === null ? (
            error ? null : <LinearProgress />
          ) : items.length ? (
            <Box sx={tray}>
              {items.map((item) => (
                <Stack key={item.name} direction="row" justifyContent="space-between" alignItems="center" sx={{ ...trayLine, pl: 1.25, pr: 0.5, py: 0.5 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{dayjs(item.savedAt).format("DD MMM YYYY, hh:mm A")}</Typography>
                  <Stack direction="row">
                    {/* A plain link: a window opened after waiting is blocked by the browser. */}
                    <Button size="small" color="inherit" component="a" href={item.url} target="_blank" rel="noopener">
                      Open
                    </Button>
                    <Button size="small" disabled={!!reading} onClick={() => restoreOne(item)}>
                      {reading === item.name ? "Reading…" : "Restore"}
                    </Button>
                  </Stack>
                </Stack>
              ))}
            </Box>
          ) : (
            <Typography variant="body2">No cloud copy yet.</Typography>
          )}
          {replacing && todays ? (
            <Alert severity="warning" sx={{ mt: 1.5 }}>
              Today&apos;s copy of {dayjs(todays.savedAt).format("hh:mm A")} will be replaced. If entries are missing now, get them back from it first.
            </Alert>
          ) : null}
          <Box sx={{ mt: 1.5 }}>
            <RestoreButton label="Upload backup file" />
          </Box>
          {restoring ? <RestoreDialog backup={restoring} onClose={() => setRestoring(null)} /> : null}
          {error ? (
            <Alert
              severity="error"
              sx={{ mt: 1 }}
              action={items === null ? <Button size="small" color="inherit" onClick={() => void load()}>Try again</Button> : undefined}
            >
              {error}
            </Alert>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button
            variant="contained"
            disabled={busy || !items}
            onClick={async () => {
              // One copy a day: today's earlier one, maybe the good one, is asked about first.
              if (todays && !replacing) {
                setReplacing(true);
                return;
              }
              setReplacing(false);
              setBusy(true);
              setError(null);
              try {
                await runIfDue(company.id, true);
                await load();
              } catch (err) {
                setError(message(err, "The backup could not be saved. Check the connection and try again."));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Saving…" : replacing ? "Replace today's copy" : "Back up now"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
