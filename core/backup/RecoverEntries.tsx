"use client";

import { APIError } from "@/rng-resource";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, Typography } from "@mui/material";
import dayjs from "dayjs";
import { useRef, useState } from "react";
import { useFYWatch } from "../state";
import type { Voucher } from "../voucher/_schema";
import { useYearContext } from "../year/context";
import { CloudBackup, useAutoBackup } from "./autoBackup";
import { Backup, parseBackup } from "./format";
import { entriesToBringBack, yearInBackup } from "./recover";

type Found = { title: string; note: string; entries: Voucher[] };
const SHOWN = 300;

/** Bring entries back into this year: lost ones, deleted ones, or from a backup. */
export function RecoverEntries() {
  const fy = useFYWatch();
  const { findLost, mutate, whenSaved, ensureAllEntries, snapshotFy } = useYearContext();
  const { list, read } = useAutoBackup();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [copies, setCopies] = useState<CloudBackup[] | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const deleted = fy.deletedEntries ?? [];

  const run = async (label: string, job: () => Promise<void>) => {
    setOpen(true);
    setBusy(label);
    setError(null);
    setDone(null);
    setFound(null);
    setCopies(null);
    try {
      await job();
    } catch (err) {
      setError(err instanceof Error && (err instanceof APIError || /backup/i.test(err.message)) ? err.message : "This did not work. Check the connection and try again.");
    } finally {
      setBusy(null);
    }
  };
  const show = (next: Found, tick: boolean) => {
    setFound(next);
    setPicked(new Set(tick ? next.entries.map((entry) => entry.id) : []));
  };
  const compare = async (old: Voucher[]) => {
    await ensureAllEntries();
    return entriesToBringBack(snapshotFy() ?? fy, old);
  };
  const left = (noBook: number) => (noBook ? ` ${noBook} more cannot come back: their book was deleted.` : "");

  const lookForLost = () =>
    run("Reading every entry", async () => {
      const entries = await findLost();
      show({ title: "Lost entries", note: "These are saved, but missing from one or both of their books.", entries }, true);
    });
  const lookInDeleted = () =>
    run("Looking", async () => {
      const { entries, noBook } = await compare(deleted.map((item) => item.voucher));
      show({ title: "Deleted entries", note: `The last 100 entries deleted by hand.${left(noBook)}`, entries }, false);
    });
  const fromBackup = async (backup: Backup, when: Date) => {
    const year = yearInBackup(backup, fy);
    if (!year) throw new APIError(`This backup has no FY ${fy.name}.`);
    const { entries, noBook } = await compare(year.transactions);
    show(
      {
        title: `Backup of ${dayjs(when).format("DD MMM YYYY, hh:mm A")}`,
        note: `${backup.company.name}. Entries in the backup that are not in this year now. Untick the ones you deleted on purpose.${left(noBook)}`,
        entries,
      },
      true
    );
  };
  const putBack = () =>
    found &&
    run("Putting back", async () => {
      const chosen = found.entries.filter((entry) => picked.has(entry.id));
      let count = 0;
      await mutate((draft) => void (count = draft.putBack(chosen)), {
        books: Array.from(new Set(chosen.flatMap((entry) => [entry.primaryBook, entry.secondaryBook]).filter((id): id is string => !!id))),
      });
      if (!(await whenSaved())) throw new APIError("The entries could not be saved. Try again.");
      setDone(`${count} ${count === 1 ? "entry is" : "entries are"} back.`);
    });

  const bookName = new Map([...fy.accounts, ...fy.ledgers].map((book) => [book.id, book.name]));
  const deletedAt = new Map(deleted.map((item) => [item.voucher.id, item.at]));

  return (
    <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, px: { xs: 1.5, md: 2 }, py: 1.5 }}>
      <Typography sx={{ fontWeight: 800, fontSize: 16 }}>Get entries back</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        You see the list first. Nothing changes until you press Put back.
      </Typography>
      <Stack direction="row" flexWrap="wrap" gap={1}>
        <Button size="small" variant="contained" onClick={lookForLost}>Find lost entries</Button>
        <Button size="small" variant="outlined" disabled={!deleted.length} onClick={lookInDeleted}>Deleted entries{deleted.length ? ` · ${deleted.length}` : ""}</Button>
        <Button size="small" variant="outlined" onClick={() => run("Reading the list", async () => setCopies(await list(fy.companyId)))}>From cloud backup</Button>
        <Button size="small" variant="outlined" onClick={() => input.current?.click()}>Upload backup file</Button>
      </Stack>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void run("Reading the file", async () => {
              const backup = parseBackup(await file.text());
              await fromBackup(backup, backup.exportedAt);
            });
          }
        }}
      />
      <Dialog open={open} onClose={busy ? undefined : () => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>{found?.title ?? (copies ? "Cloud backups" : "Get entries back")}</DialogTitle>
        <DialogContent>
          {busy ? (
            <Box>
              <Typography variant="body2" sx={{ mb: 0.75 }}>{busy}…</Typography>
              <LinearProgress />
            </Box>
          ) : null}
          {error ? <Alert severity="error">{error}</Alert> : null}
          {done ? <Alert severity="success">{done}</Alert> : null}
          {copies && !copies.length ? <Typography variant="body2">No cloud copy yet.</Typography> : null}
          {copies?.map((copy) => (
            <Stack key={copy.name} direction="row" alignItems="center" justifyContent="space-between" sx={{ py: 0.5, "& + &": { borderTop: 1, borderColor: "divider" } }}>
              <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{dayjs(copy.savedAt).format("DD MMM YYYY, hh:mm A")}</Typography>
              <Button size="small" onClick={() => run("Reading the backup", async () => fromBackup(parseBackup(await read(copy)), copy.savedAt))}>Compare</Button>
            </Stack>
          ))}
          {found ? (
            <>
              <Typography variant="body2" color="text.secondary">{found.note}</Typography>
              {found.entries.length ? (
                <>
                  <Button size="small" sx={{ my: 0.5 }} onClick={() => setPicked(new Set(picked.size === found.entries.length ? [] : found.entries.map((entry) => entry.id)))}>
                    {picked.size === found.entries.length ? "Untick all" : `Tick all ${found.entries.length}`}
                  </Button>
                  {found.entries.slice(0, SHOWN).map((entry) => {
                    const at = found.title === "Deleted entries" ? deletedAt.get(entry.id) : undefined;
                    return (
                      <Stack key={entry.id} component="label" direction="row" alignItems="center" gap={0.5} sx={{ fontSize: 13.5, cursor: "pointer", borderTop: "1px solid #F4F4F5" }}>
                        <Checkbox
                          size="small"
                          checked={picked.has(entry.id)}
                          onChange={() =>
                            setPicked((prev) => {
                              const next = new Set(prev);
                              if (!next.delete(entry.id)) next.add(entry.id);
                              return next;
                            })
                          }
                        />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <b>{fireDateString(entry.date)} · {[entry.primaryBook, entry.secondaryBook].map((id) => id && bookName.get(id)).filter(Boolean).join(" ↔ ")}</b>
                          <Box component="span" sx={{ color: "text.secondary" }}>
                            {entry.particular ? ` · ${entry.particular}` : ""}
                            {at ? ` · deleted ${dayjs(fireDate(at)).format("DD MMM, hh:mm A")}` : ""}
                          </Box>
                        </Box>
                        <Box sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{currency(entry.amount).trim()}</Box>
                      </Stack>
                    );
                  })}
                  {found.entries.length > SHOWN ? <Typography variant="body2" sx={{ mt: 1 }}>and {found.entries.length - SHOWN} more</Typography> : null}
                </>
              ) : (
                <Alert severity="success" sx={{ mt: 1 }}>Nothing is missing.</Alert>
              )}
              {fy.locked && found.entries.length ? <Alert severity="warning" sx={{ mt: 1 }}>This year is locked. Unlock it to put entries back.</Alert> : null}
            </>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" disabled={!!busy} onClick={() => setOpen(false)}>Close</Button>
          {found?.entries.length ? (
            <Button variant="contained" disabled={!!busy || !picked.size || !!fy.locked} onClick={putBack}>Put back {picked.size}</Button>
          ) : null}
        </DialogActions>
      </Dialog>
    </Box>
  );
}
