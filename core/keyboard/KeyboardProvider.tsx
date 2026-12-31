"use client";

import { Button, Snackbar } from "@mui/material";
import { useAsked, usePathname } from "@/core/navigation/address";
import { readPlace } from "@/core/navigation/place";
import { useRouter } from "@/core/navigation/useRouter";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { dayInName, takeSharedFiles } from "../bills/sharedFiles";
import { useAppLock } from "../lock/appLock";
import { useFYWatch } from "../state";
import { alphabetical } from "../utils/sortOrder";
import { CalculatorDialog, EntryDialog, ManyEntriesDialog, RecurringDialog, ShortcutsHelp } from "../windows";
import type { EntryPrefill } from "../voucher/components/useEntryForm";
import type { Voucher } from "../voucher/_schema";
import { lastEntryBookId } from "../voucher/lastBook";
import { useDeleteEntries } from "../voucher/UndoDelete";
import { KeyboardContext, KeyboardValue } from "./keyboardContext";
import { type Arrow, stepTo } from "./rowSteps";

export { useKeyboard } from "./keyboardContext";

export const OPEN_REPORT_EVENT = "rng:open-report";
export const OPEN_SHORTCUTS_EVENT = "rng:shortcuts";

type EntryRequest = { key: number; bookId?: string | null; prefill?: EntryPrefill };

/** Typing in a box, or a dialog or menu on top: page shortcuts stay quiet. */
export function shortcutsBlocked(target: EventTarget | null) {
  const element = target as HTMLElement | null;
  if (element?.closest?.("input, textarea, select, [contenteditable=true], [role=combobox]")) return true;
  return !!document.querySelector("[role=dialog], [role=presentation] [role=menu]");
}

const visibleRows = () =>
  Array.from(document.querySelectorAll<HTMLElement>("[data-entry-row]")).filter(
    (row) => row.offsetParent !== null
  );

function focusRow(row: HTMLElement | undefined) {
  if (!row) return;
  row.focus({ preventScroll: true });
  row.scrollIntoView({ block: "nearest" });
}

/** Moves between entries with the arrow keys (also j / k, Home, End); where they are cards beside each other, in all four directions. */
function moveInRows(event: KeyboardEvent) {
  const rows = visibleRows();
  if (!rows.length) return false;
  const at = rows.indexOf(event.target as HTMLElement);
  const down = event.key === "ArrowDown" || event.key === "j";
  const up = event.key === "ArrowUp" || event.key === "k";
  if (event.key === "Home" && at >= 0) return focusRow(rows[0]), true;
  if (event.key === "End" && at >= 0) return focusRow(rows[rows.length - 1]), true;
  if (event.key.startsWith("Arrow") && at >= 0) {
    const to = stepTo(rows.map((row) => row.getBoundingClientRect()), at, event.key as Arrow);
    if (to !== null) focusRow(rows[to]);
    return to !== null;
  }
  if (!down && !up) return false;
  if (at < 0) {
    // Nothing chosen yet: the first arrow press picks the first entry.
    if (document.activeElement && document.activeElement !== document.body) return false;
    focusRow(down ? rows[0] : rows[rows.length - 1]);
    return true;
  }
  focusRow(rows[Math.min(rows.length - 1, Math.max(0, at + (down ? 1 : -1)))]);
  return true;
}

export function KeyboardProvider({ children }: { children: React.ReactNode }) {
  const fy = useFYWatch();
  const router = useRouter();
  const pathname = usePathname();
  const [entry, setEntry] = useState<EntryRequest | null>(null);
  /** What was entered last: the form is closed by then, and the page may not show that book. */
  const [saved, setSaved] = useState<{ text: string; bookId: string } | null>(null);
  const [many, setMany] = useState<{ key: number; bookId: string | null } | null>(null);
  /** After many entries: those that were made, or how many still wait to be saved. */
  const [manyNote, setManyNote] = useState<{ made?: Voucher[]; waiting?: number; bookId: string | null } | null>(null);
  const deleteEntries = useDeleteEntries();
  const [recurring, setRecurring] = useState(false);
  const [calculator, setCalculator] = useState<{ id?: string } | null>(null);
  const [help, setHelp] = useState(false);

  const page = useMemo(() => {
    const place = readPlace(pathname);
    return place.page === "book" ? { kind: place.kind, id: place.bookId } : null;
  }, [pathname]);
  const currentBookId = page?.id ?? null;

  const openEntry = useCallback<KeyboardValue["openEntry"]>(
    (options) => {
      if (fy.locked) return;
      // The open book, unless it is locked: then the one used last.
      const open = [...fy.accounts, ...fy.ledgers].find((book) => book.id === currentBookId);
      setEntry((prev) => ({
        key: (prev?.key ?? 0) + 1,
        bookId: options?.bookId !== undefined ? options.bookId : open && !open.locked ? open.id : lastEntryBookId(fy.id) ?? null,
        prefill: options?.prefill,
      }));
    },
    [currentBookId, fy.accounts, fy.id, fy.ledgers, fy.locked]
  );
  const openMany = useCallback<KeyboardValue["openMany"]>(
    (bookId = currentBookId) => {
      if (fy.locked) return;
      const book = [...fy.accounts, ...fy.ledgers].find((one) => one.id === bookId);
      setManyNote(null);
      setMany((prev) => ({ key: (prev?.key ?? 0) + 1, bookId: book && !book.locked ? book.id : null }));
    },
    [currentBookId, fy.accounts, fy.ledgers, fy.locked]
  );
  const openRecurring = useCallback(() => setRecurring(true), []);
  const openCalculator = useCallback((id?: string) => setCalculator({ id }), []);
  const openShortcuts = useCallback(() => setHelp(true), []);
  /** Shared from another app: mostly the screenshot of a payment made, on the day in its name or else today. */
  const openShared = useCallback(async () => {
    const files = await takeSharedFiles();
    openEntry({ prefill: { files, type: "DR", date: files.map((file) => dayInName(file.name)).find(Boolean) ?? new Date() } });
  }, [openEntry]);
  // "?do=entry" and "?do=monthly" come from notifications and the app icon's menu,
  // "?do=shared" from the phone's share list.
  const wanted = useAsked("do");
  const locked = !!useAppLock()?.locked;
  useEffect(() => {
    // Nothing opens behind the lock screen; it waits for the finger.
    if (!wanted || locked) return;
    router.replace(window.location.pathname);
    if (wanted === "entry") openEntry();
    if (wanted === "shared") void openShared();
    if (wanted === "monthly") openRecurring();
    // Once for each time it is asked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, locked]);
  const openReport = useCallback((format?: "pdf" | "excel") => {
    window.dispatchEvent(new CustomEvent(OPEN_REPORT_EVENT, { detail: format }));
  }, []);

  useEffect(() => {
    const show = () => setHelp(true);
    window.addEventListener(OPEN_SHORTCUTS_EVENT, show);
    return () => window.removeEventListener(OPEN_SHORTCUTS_EVENT, show);
  }, []);

  useEffect(() => {
    const stepBook = (by: number) => {
      if (!page) return;
      const list: { id: string; name: string }[] =
        page.kind === "account" ? alphabetical(fy.accounts) : alphabetical(fy.ledgers);
      const at = list.findIndex((book) => book.id === page.id);
      const next = list[(at + by + list.length) % list.length];
      if (next && next.id !== page.id) router.push(`/company/${fy.id}/${page.kind}/${next.id}`);
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const onRow = (event.target as HTMLElement)?.hasAttribute?.("data-entry-row");
      if (!onRow && shortcutsBlocked(event.target)) return;
      if (event.key === "?") {
        event.preventDefault();
        setHelp(true);
      } else if (event.key === "n" || event.key === "N") {
        if (fy.locked) return;
        event.preventDefault();
        if (event.shiftKey) openMany();
        else openEntry();
      } else if (event.key === "T" && page && !fy.locked) {
        event.preventDefault();
        openEntry();
      } else if (event.key === "[" || event.key === "]") {
        event.preventDefault();
        stepBook(event.key === "]" ? 1 : -1);
      } else if (event.key === " " && onRow) {
        // Space ticks the entry, to edit or delete several.
        event.preventDefault();
        const row = event.target as HTMLElement;
        const box = row.querySelector<HTMLInputElement>("input[type=checkbox]");
        if (box) box.click();
        else row.click();
      } else if (moveInRows(event)) {
        event.preventDefault();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [fy.accounts, fy.id, fy.ledgers, fy.locked, openEntry, openMany, page, router]);

  const savedBook = saved ? [...fy.accounts, ...fy.ledgers].find((book) => book.id === saved.bookId) : undefined;
  const canAddEntry = !fy.locked;
  const value = useMemo(
    () => ({ canAddEntry, openEntry, openMany, openRecurring, openCalculator, openReport, openShortcuts, currentBookId }),
    [canAddEntry, currentBookId, openCalculator, openEntry, openMany, openRecurring, openReport, openShortcuts]
  );

  return (
    <KeyboardContext.Provider value={value}>
      {children}
      {entry ? (
        <EntryDialog
          key={entry.key}
          defaultBookId={entry.bookId}
          prefill={entry.prefill}
          onClose={() => setEntry(null)}
          onSaved={setSaved}
        />
      ) : null}
      <Snackbar
        open={!!saved}
        autoHideDuration={4000}
        onClose={() => setSaved(null)}
        message={saved ? `Saved ${saved.text}` : ""}
        action={
          savedBook && savedBook.id !== currentBookId ? (
            <Button
              size="small"
              sx={{ color: "inherit", fontWeight: 700 }}
              onClick={() => {
                setSaved(null);
                router.push(`/company/${fy.id}/${savedBook.recordType === "account-book" ? "account" : "ledger"}/${savedBook.id}`);
              }}
            >
              Open {savedBook.name}
            </Button>
          ) : undefined
        }
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
      {many ? (
        <ManyEntriesDialog
          key={many.key}
          bookId={many.bookId}
          onClose={(waiting) => {
            setMany(null);
            if (waiting) setManyNote({ waiting, bookId: many.bookId });
          }}
          onSaved={(made) => setManyNote({ made, bookId: many.bookId })}
        />
      ) : null}
      <Snackbar
        open={!!manyNote}
        autoHideDuration={8000}
        onClose={(_, reason) => reason !== "clickaway" && setManyNote(null)}
        message={manyNote?.made ? `${manyNote.made.length} ${manyNote.made.length === 1 ? "entry" : "entries"} saved` : manyNote ? `${manyNote.waiting} ${manyNote.waiting === 1 ? "entry" : "entries"} kept, not saved yet` : ""}
        action={
          manyNote ? (
            <Button
              size="small"
              sx={{ color: "inherit", fontWeight: 700 }}
              onClick={() => {
                setManyNote(null);
                if (manyNote.made) void deleteEntries(manyNote.made);
                else openMany(manyNote.bookId);
              }}
            >
              {manyNote.made ? "Undo" : "Open again"}
            </Button>
          ) : undefined
        }
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
      {recurring ? <RecurringDialog onClose={() => setRecurring(false)} /> : null}
      {calculator ? <CalculatorDialog id={calculator.id} onClose={() => setCalculator(null)} /> : null}
      {help ? <ShortcutsHelp onClose={() => setHelp(false)} bookPage={!!page} /> : null}
    </KeyboardContext.Provider>
  );
}
