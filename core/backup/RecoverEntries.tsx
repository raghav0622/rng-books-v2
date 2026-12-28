"use client";

import { APIError } from "@/rng-resource";
import { currency, fireDate, fireDateString } from "@/schema-utils";
import { Alert, Button, Checkbox, DialogActions, DialogContent, DialogTitle, LinearProgress } from "@mui/material";
import { Box, CloseButton, Dialog, Stack, Typography } from "@/components/ui";
import dayjs from "dayjs";
import { useEffect, useRef, useState } from "react";
import { Block, BlockTitle } from "../group/Block";
import { useFYWatch } from "../state";
import { tokens, tray, trayLine } from "../theme/theme";
import type { Voucher } from "../voucher/_schema";
import { useYearContext } from "../year/context";
import type { NotSaved } from "../year/session";
import { CloudBackup, useAutoBackup } from "./autoBackup";
import { Backup, parseBackup } from "./format";
import { entriesToBringBack, yearInBackup } from "./recover";

type Found = {
  title: string;
  note: string;
  entries: Voucher[];
  /** From the list of entries that were not added: those with a place in the year, and those without. */
  notAdded?: { all: NotSaved[]; noPlace: NotSaved[] };
};
const SHOWN = 300;

/** Bring entries back into this year: lost ones, deleted ones, or from a backup. */
export function RecoverEntries() {
  const fy = useFYWatch();
  const { findLost, mutate, whenSaved, ensureAllEntries, snapshotFy, notSaved, forgetNotSaved } = useYearContext();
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
  const [notAdded, setNotAdded] = useState(0);
  // Looked up again whenever the year changes: that is when an entry may have been left out.
  useEffect(() => {
    let live = true;
    void notSaved().then((list) => live && setNotAdded(list.length));
    return () => {
      live = false;
    };
  }, [fy, notSaved]);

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

  const lookInNotAdded = () =>
    run("Looking", async () => {
      const all = await notSaved();
      const { entries } = await compare(all.map((item) => item.voucher));
      const able = new Set(entries.map((entry) => entry.id));
      const there = new Set((snapshotFy() ?? fy).transactionIds);
      // Put back already, on this device or another.
      await forgetNotSaved(all.map((item) => item.voucher.id).filter((id) => there.has(id)));
      show(
        {
          title: "Entries not added",
          note: "Made on this device, but the year could not take them then.",
          // As they were made: their attachments are still there.
          entries: all.map((item) => item.voucher).filter((entry) => able.has(entry.id)),
          notAdded: { all, noPlace: all.filter(({ voucher }) => !able.has(voucher.id) && !there.has(voucher.id)) },
        },
        true
      );
    });
  const forget = (items: NotSaved[]) =>
    run("Clearing", async () => {
      const ids = items.map((item) => item.voucher.id);
      await forgetNotSaved(ids);
      setNotAdded((count) => count - ids.length);
      setDone("The list is cleared.");
    });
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
      if (found.notAdded) {
        await forgetNotSaved(chosen.map((entry) => entry.id));
        setNotAdded((all) => all - chosen.length);
      }
      setDone(`${count} ${count === 1 ? "entry is" : "entries are"} back.`);
    });

  const bookName = new Map([...fy.accounts, ...fy.ledgers].map((book) => [book.id, book.name]));
  const deletedAt = new Map(deleted.map((item) => [item.voucher.id, item.at]));

  return (
    <Block aria-label="Get entries back">
      <BlockTitle>Get entries back</BlockTitle>
      <Typography sx={{ px: "5px", pb: 0.9, fontSize: 13, lineHeight: 1.4, color: tokens.inkSoft }}>
        You see the list first. Nothing changes until you press Put back.
      </Typography>
      <Stack direction="row" flexWrap="wrap" gap="4px" sx={{ "& > *": { flex: "1 1 auto" }, "& > .MuiButton-outlined": { bgcolor: "#fff", "&:active": { bgcolor: tokens.glow }, "&.Mui-disabled": { bgcolor: "rgba(255,255,255,.5)" }, "@media (hover: hover)": { "&:hover": { bgcolor: tokens.glow } } } }}>
        {notAdded > 0 ? <Button size="small" variant="contained" onClick={lookInNotAdded}>Not added: {notAdded}</Button> : null}
        <Button size="small" variant="outlined" onClick={lookForLost}>Find lost entries</Button>
        <Button size="small" variant="outlined" disabled={!deleted.length} onClick={lookInDeleted}>Deleted entries{deleted.length ? `: ${deleted.length}` : ""}</Button>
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
        <DialogTitle>
          {found?.title ?? (copies ? "Cloud backups" : "Get entries back")}
          <CloseButton disabled={!!busy} onClick={() => setOpen(false)} />
        </DialogTitle>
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
          {copies?.length ? (
            <Box sx={tray}>
              {copies.map((copy) => (
                <Stack key={copy.name} direction="row" alignItems="center" justifyContent="space-between" sx={{ ...trayLine, pl: 1.25, pr: 0.5, py: 0.5 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{dayjs(copy.savedAt).format("DD MMM YYYY, hh:mm A")}</Typography>
                  <Button size="small" onClick={() => run("Reading the backup", async () => fromBackup(parseBackup(await read(copy)), copy.savedAt))}>Compare</Button>
                </Stack>
              ))}
            </Box>
          ) : null}
          {found ? (
            <>
              <Typography variant="body2" color="text.secondary">{found.note}</Typography>
              {found.entries.length ? (
                <>
                  <Button size="small" sx={{ my: 0.5 }} onClick={() => setPicked(new Set(picked.size === found.entries.length ? [] : found.entries.map((entry) => entry.id)))}>
                    {picked.size === found.entries.length ? "Untick all" : `Tick all ${found.entries.length}`}
                  </Button>
                  <Box sx={tray}>{found.entries.slice(0, SHOWN).map((entry) => {
                    const at = found.title === "Deleted entries" ? deletedAt.get(entry.id) : undefined;
                    return (
                      <Stack key={entry.id} component="label" direction="row" alignItems="center" gap={0.5} sx={{ ...trayLine, pr: 1.25, fontSize: 13.5, cursor: "pointer" }}>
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
                  })}</Box>
                  {found.entries.length > SHOWN ? <Typography variant="body2" sx={{ mt: 1 }}>and {found.entries.length - SHOWN} more</Typography> : null}
                </>
              ) : found.notAdded?.noPlace.length ? null : (
                <Alert severity="success" sx={{ mt: 1 }}>Nothing is missing.</Alert>
              )}
              {found.notAdded?.noPlace.length ? (
                <Alert
                  severity="warning"
                  sx={{ mt: 1 }}
                  action={<Button size="small" color="inherit" onClick={() => void forget(found.notAdded!.noPlace)}>Clear</Button>}
                >
                  No place for these in the year now: their book was deleted, or it has an opening already. Enter them again if you need them.
                  {found.notAdded.noPlace.map(({ voucher, books }) => (
                    <Box key={voucher.id} sx={{ mt: 0.5, fontWeight: 600 }}>
                      {fireDateString(voucher.date)}, {books.filter(Boolean).join(" ↔ ") || "deleted book"}, {currency(voucher.amount).trim()}
                      {voucher.particular ? <Box component="span" sx={{ fontWeight: 400 }}> {voucher.particular}</Box> : null}
                    </Box>
                  ))}
                </Alert>
              ) : null}
              {fy.locked && found.entries.length ? <Alert severity="warning" sx={{ mt: 1 }}>This year is locked. Unlock it to put entries back.</Alert> : null}
            </>
          ) : null}
        </DialogContent>
        {found?.entries.length ? (
          <DialogActions>
            <Button variant="contained" disabled={!!busy || !picked.size || !!fy.locked} onClick={putBack}>Put back {picked.size}</Button>
          </DialogActions>
        ) : null}
      </Dialog>
    </Block>
  );
}
