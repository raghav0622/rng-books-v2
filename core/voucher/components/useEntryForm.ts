"use client";

import { APIError } from "@/rng-resource";
import { currency, fireDate, isWithinDays } from "@/schema-utils";
import dayjs from "dayjs";
import { useEffect, useMemo, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { useAccountsList } from "../../account";
import { deleteBillFiles, useBillStorage, useSendBill } from "../../bills/_api";
import { addPicked } from "../../bills/shrinkImage";
import { useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { alphabetical } from "../../utils/sortOrder";
import { useYearContext } from "../../year/context";
import { useVoucherAPI } from "../_api";
import { Bill, BookType, SimpleVoucher } from "../_schema";
import { duplicateKey } from "../duplicates";
import { evaluateAmount, parseSmartDate, pastNarrations, usualBooks } from "../keyboardEntry";

/** Values a new entry starts with (a copy, a quick entry from search, a shared file). */
export type EntryPrefill = {
  date?: Date;
  secondaryBook?: string | null;
  amount?: number;
  type?: "CR" | "DR";
  particular?: string | null;
  reference?: string | null;
  /** Shared from another app. Empty: it was shared, but did not arrive. */
  files?: File[];
};

export type EntryFormProps = {
  /** The book chosen first. */
  defaultBookId?: string | null;
  prefill?: EntryPrefill;
  /** Set: this entry is edited, instead of a new one made. */
  editing?: SimpleVoucher;
  onClose: () => void;
  /** After the last entry, when the form closes: what was saved, and in which book. */
  onSaved?: (saved: { text: string; bookId: string }) => void;
};

export type EntryBook = { id: string; name: string; recordType: string; group?: string; locked?: boolean };
export type EntryProblem = "book" | "date" | "linked" | "amount";

export const SHOW_DATE = "DD-MM-YY";
const today = () => dayjs().format("YYYY-MM-DD");

/** The last date used, for as long as it is the same day: the next entry usually follows it. */
const lastUsed: { date?: Date; on?: string } = {};
const recentDate = () => (lastUsed.on === today() ? lastUsed.date : undefined);

/** The last book used in each year, kept on the device: a phone closes the app often. */
const lastBooks = new Map<string, string>();
const lastBookKey = (fyId: string) => "rng-books:last-book:" + fyId;
export function lastEntryBookId(fyId: string): string | undefined {
  try {
    return lastBooks.get(fyId) ?? localStorage.getItem(lastBookKey(fyId)) ?? undefined;
  } catch {
    return undefined;
  }
}
function rememberBook(fyId: string, bookId: string) {
  lastBooks.set(fyId, bookId);
  try {
    localStorage.setItem(lastBookKey(fyId), bookId);
  } catch {}
}

/** What an entry form knows and does; phones and wide screens only draw it differently. */
export function useEntryForm({ defaultBookId, prefill, editing, onClose, onSaved }: EntryFormProps) {
  const fy = useFYWatch();
  const fyStart = fireDate(fy.fyStart);
  const fyEnd = fireDate(fy.fyEnd);
  const { createSimpleVoucher, updateSimpleVoucher, findDuplicateEntry } = useVoucherAPI();
  const { ensureBookEntries, whenSaved } = useYearContext();
  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();
  const storage = useBillStorage();
  const sendBill = useSendBill();

  const books = useMemo(
    () => [...alphabetical(accounts), ...alphabetical(ledgers)] as EntryBook[],
    [accounts, ledgers]
  );
  const findBook = (id?: string | null) => books.find((book) => book.id === id) ?? null;

  const [firstDate] = useState(() => {
    if (editing) return fireDate(editing.date);
    const known = prefill?.date ?? recentDate();
    if (known && isWithinDays(known, fyStart, fyEnd)) return known;
    const now = new Date();
    return isWithinDays(now, fyStart, fyEnd) ? now : fyStart;
  });
  const [bookId, setBookId] = useState<string | null>(editing?.primaryBook ?? defaultBookId ?? null);
  const [linkedId, setLinkedId] = useState<string | null>(editing?.secondaryBook ?? prefill?.secondaryBook ?? null);
  const [dateText, setDateText] = useState(() => dayjs(firstDate).format(SHOW_DATE));
  const [amountText, setAmountText] = useState(() => String(editing?.amount ?? prefill?.amount ?? ""));
  const [type, setType] = useState<"CR" | "DR">(editing?.type ?? prefill?.type ?? "CR");
  const [particular, setParticular] = useState(editing?.particular ?? prefill?.particular ?? "");
  const [reference, setReference] = useState(editing?.reference ?? prefill?.reference ?? "");
  const [shared] = useState(() => addPicked([], prefill?.files ?? []));
  const [files, setFiles] = useState(shared.files);
  const [error, setError] = useState<string | null>(
    prefill?.files && !prefill.files.length ? "The shared file did not arrive. Add it with “Add attachment”." : shared.problem
  );
  const [saved, setSaved] = useState<{ count: number; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  // The duplicate the user was already warned about; saving it again goes through.
  const warnedKey = useRef<string | null>(null);

  // Whether closing by mistake would lose something that was typed or picked.
  const values = { bookId, linkedId, dateText, amountText, type, particular, reference };
  const [start, setStart] = useState(values);
  const changed =
    files.length > 0 || (Object.keys(values) as (keyof typeof values)[]).some((key) => values[key] !== start[key]);

  const book = findBook(bookId);
  const linked = findBook(linkedId);
  const date = parseSmartDate(dateText, { fyStart, fyEnd, base: recentDate() ?? firstDate });
  const amount = evaluateAmount(amountText);

  // Saving needs both books' entries anyway; read now they also tell what usually goes with them.
  useEffect(() => {
    [book?.id, linked?.id].forEach((id) => id && void ensureBookEntries(id).catch(() => undefined));
  }, [book?.id, linked?.id, ensureBookEntries]);

  const all = useMemo(() => [...accounts, ...ledgers], [accounts, ledgers]);
  type Row = Parameters<typeof pastNarrations>[0][number] & Parameters<typeof usualBooks>[0][number];
  const linesOf = (id?: string) => (all.find((row) => row.id === id)?.transactions ?? []) as Row[];
  const bookLines = linesOf(book?.id);
  const linkedLines = linesOf(linked?.id);

  /** Narrations used before with the linked book, newest first: one pick fills it. */
  const pastNotes = useMemo(
    () => (linked ? pastNarrations([...(fy.transactions as Row[]), ...bookLines, ...linkedLines], linked.id) : []),
    [linked, fy.transactions, bookLines, linkedLines]
  );
  /** Books that usually go with the chosen one: most entries need no search. */
  const usual = useMemo(() => {
    if (!book) return [];
    return usualBooks(bookLines, book.id, type, 12)
      .map((id) => books.find((row) => row.id === id))
      .filter((row): row is EntryBook => !!row && !row.locked)
      .slice(0, 6);
  }, [book, bookLines, books, type]);

  const problems: Record<EntryProblem, string | null> = {
    book: !book ? "Pick the book" : book.locked ? "This book is locked" : null,
    date: !date
      ? "Not a date. Try 5, 5/4 or 05-04-26"
      : !isWithinDays(date, fyStart, fyEnd)
        ? `Outside FY ${fy.name}`
        : null,
    linked: !linked ? "Pick the other book" : linked.id === book?.id ? "Pick a different book" : null,
    amount: amount === null ? "Not an amount" : amount <= 0 ? "More than zero" : null,
  };
  const firstProblem = (Object.keys(problems) as EntryProblem[]).find((key) => problems[key]) ?? null;

  const addFiles = (picked: File[]) => {
    const next = addPicked(files, picked);
    setFiles(next.files);
    setError(next.problem);
  };
  const removeFile = (id: string) => setFiles((prev) => prev.filter((item) => item.id !== id));

  /** Sends the picked files first: the entry then has them from its first moment. */
  const sendFiles = async () => {
    if (!files.length) return undefined;
    if (!navigator.onLine) {
      throw new APIError("An attachment needs the internet. Remove it to save the entry now, and add it later.");
    }
    const id = uuidv4();
    const sent = await Promise.allSettled(files.map((item) => sendBill(id, item.file)));
    const bills = sent.flatMap((item) => (item.status === "fulfilled" ? [item.value] : []));
    const failed = sent.find((item): item is PromiseRejectedResult => item.status === "rejected");
    if (failed) {
      void deleteBillFiles(storage, bills);
      const why = failed.reason instanceof APIError ? failed.reason.message : "The attachment could not be sent.";
      throw new APIError(`${why} You can also remove it and save the entry without it.`);
    }
    return { id, bills };
  };

  /** Saves it, then closes the form or clears it for `another`. False when it was not saved. */
  const save = async (another: boolean): Promise<boolean> => {
    setTouched(true);
    setError(null);
    if (busy || firstProblem) return false;
    const payload = {
      date: date!,
      amount: amount!,
      type,
      particular: particular.trim() || undefined,
      reference: reference.trim() || undefined,
      primaryBook: book!.id,
      primaryBookType: book!.recordType as BookType,
      secondaryBook: linked!.id,
      secondaryBookType: linked!.recordType as BookType,
    };
    if (editing) {
      updateSimpleVoucher(editing, payload);
      onClose();
      return true;
    }
    setBusy(true);
    let sent: { id: string; bills: Bill[] } | undefined;
    try {
      const key = duplicateKey(payload);
      if (warnedKey.current !== key && (await findDuplicateEntry(payload))) {
        warnedKey.current = key;
        throw new APIError(
          `${currency(payload.amount).trim()} with ${linked!.name} on ${dayjs(payload.date).format(SHOW_DATE)} is already entered. Save again to add it anyway.`
        );
      }
      sent = await sendFiles();
      await createSimpleVoucher(payload, sent);
      const bills = sent?.bills;
      // Taken back because it could not be saved: its files go too.
      if (bills) void whenSaved().then((kept) => (kept ? undefined : deleteBillFiles(storage, bills)));
      warnedKey.current = null;
      lastUsed.date = payload.date;
      lastUsed.on = today();
      rememberBook(fy.id, payload.primaryBook);
      const text = `${currency(payload.amount).trim()} with ${linked!.name}`;
      if (!another) {
        onSaved?.({ text, bookId: payload.primaryBook });
        onClose();
        return true;
      }
      setSaved((prev) => ({ count: (prev?.count ?? 0) + 1, text }));
      const blank = { linkedId: null, dateText: dayjs(payload.date).format(SHOW_DATE), amountText: "", particular: "", reference: "" };
      setStart({ bookId, type, ...blank });
      setLinkedId(blank.linkedId);
      setDateText(blank.dateText);
      setAmountText(blank.amountText);
      setParticular(blank.particular);
      setReference(blank.reference);
      setFiles([]);
      setTouched(false);
      return true;
    } catch (err) {
      if (sent) void deleteBillFiles(storage, sent.bills);
      setError(err instanceof APIError ? err.message : "The entry could not be saved. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    fy,
    fyStart,
    fyEnd,
    editing,
    /** Every book, A to Z, accounts first. */
    books,
    book,
    setBook: (next: EntryBook | null) => {
      setBookId(next?.id ?? null);
      if (next && linkedId === next.id) setLinkedId(null);
    },
    linked,
    setLinked: (next: EntryBook | null) => setLinkedId(next?.id ?? null),
    usual,
    date,
    dateText,
    setDateText,
    setDate: (next: Date) => setDateText(dayjs(next).format(SHOW_DATE)),
    shiftDate: (days: number) => setDateText(dayjs(date ?? firstDate).add(days, "day").format(SHOW_DATE)),
    amount,
    amountText,
    setAmountText,
    type,
    setType,
    particular,
    setParticular,
    pastNotes,
    reference,
    setReference,
    files,
    /** The entry is being made for these files: they are looked at while it is typed. */
    filesFirst: shared.files.length > 0 && !saved,
    changed,
    addFiles,
    removeFile,
    firstProblem,
    /** What is wrong with a box, once saving was tried. */
    problem: (key: EntryProblem) => (touched ? problems[key] : null),
    error,
    saved,
    busy,
    save,
  };
}

export type EntryForm = ReturnType<typeof useEntryForm>;
