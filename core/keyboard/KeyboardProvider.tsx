"use client";

import { Button, Snackbar } from "@mui/material";
import dynamic from "next/dynamic";
import { usePathname, useSearchParams } from "next/navigation";
import { useRouter } from "@/core/navigation/useRouter";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { dayInName, takeSharedFiles } from "../bills/sharedFiles";
import { useAppLock } from "../lock/appLock";
import { useFYWatch } from "../state";
import { alphabetical } from "../utils/sortOrder";
import { EntryDialog } from "../voucher/components/EntryDialog";
import { EntryPrefill, lastEntryBookId } from "../voucher/components/useEntryForm";
import { KeyboardContext, KeyboardValue } from "./keyboardContext";
import { ShortcutsHelp } from "./ShortcutsHelp";

export { useKeyboard } from "./keyboardContext";

const RecurringDialog = dynamic(
  () => import("../recurring/RecurringDialog").then((m) => m.RecurringDialog),
  { ssr: false }
);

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

/** Moves between entry rows with the arrow keys (also j / k, Home, End). */
function moveInRows(event: KeyboardEvent) {
  const rows = visibleRows();
  if (!rows.length) return false;
  const at = rows.indexOf(event.target as HTMLElement);
  const down = event.key === "ArrowDown" || event.key === "j";
  const up = event.key === "ArrowUp" || event.key === "k";
  if (event.key === "Home" && at >= 0) return focusRow(rows[0]), true;
  if (event.key === "End" && at >= 0) return focusRow(rows[rows.length - 1]), true;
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
  const [recurring, setRecurring] = useState(false);
  const [help, setHelp] = useState(false);

  const page = useMemo(() => {
    const match = /\/company\/[^/]+\/(account|ledger)\/([^/?#]+)/.exec(pathname ?? "");
    return match ? { kind: match[1] as "account" | "ledger", id: match[2] } : null;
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
  const openRecurring = useCallback(() => setRecurring(true), []);
  const openShortcuts = useCallback(() => setHelp(true), []);
  /** Shared from another app: mostly the screenshot of a payment made, on the day in its name or else today. */
  const openShared = useCallback(async () => {
    const files = await takeSharedFiles();
    openEntry({ prefill: { files, type: "DR", date: files.map((file) => dayInName(file.name)).find(Boolean) ?? new Date() } });
  }, [openEntry]);
  // "?do=entry" and "?do=monthly" come from notifications and the app icon's menu,
  // "?do=shared" from the phone's share list.
  const wanted = useSearchParams()?.get("do");
  const locked = !!useAppLock()?.locked;
  useEffect(() => {
    // Nothing opens behind the lock screen; it waits for the finger.
    if (!wanted || locked) return;
    window.history.replaceState(null, "", window.location.pathname);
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
        if (event.shiftKey || fy.locked) return;
        event.preventDefault();
        openEntry();
      } else if (event.key === "T" && page && !fy.locked) {
        event.preventDefault();
        openEntry();
      } else if (event.key === "[" || event.key === "]") {
        event.preventDefault();
        stepBook(event.key === "]" ? 1 : -1);
      } else if (event.key === " " && onRow) {
        // Space ticks the entry for "Edit selected".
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
  }, [fy.accounts, fy.id, fy.ledgers, fy.locked, openEntry, page, router]);

  const savedBook = saved ? [...fy.accounts, ...fy.ledgers].find((book) => book.id === saved.bookId) : undefined;
  const canAddEntry = !fy.locked;
  const value = useMemo(
    () => ({ canAddEntry, openEntry, openRecurring, openReport, openShortcuts, currentBookId }),
    [canAddEntry, currentBookId, openEntry, openRecurring, openReport, openShortcuts]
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
              sx={{ color: "inherit", fontWeight: 800 }}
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
        sx={{ bottom: { xs: "calc(80px + env(safe-area-inset-bottom))", md: 24 } }}
      />
      {recurring ? <RecurringDialog onClose={() => setRecurring(false)} /> : null}
      {help ? <ShortcutsHelp onClose={() => setHelp(false)} bookPage={!!page} /> : null}
    </KeyboardContext.Provider>
  );
}
