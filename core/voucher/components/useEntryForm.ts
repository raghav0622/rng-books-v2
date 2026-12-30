"use client";

import { reportSaveFailed } from "@/core/year/saveFailed";
import { APIError } from "@/rng-resource";
import { currency, fireDate, isWithinDays } from "@/schema-utils";
import dayjs from "dayjs";
import { useEffect, useMemo, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { useAccountsList } from "../../account";
import { flashBooks } from "../../book/flash";
import { examplesFrom, suggestBooks } from "../../bank/suggestBooks";
import { deleteBillFiles, useBillStorage, useSendBill } from "../../bills/_api";
import { EntryValues, fillFromPayment, takeBack } from "../../bills/fillFromPayment";
import { ownAccount, rememberOwnAccount } from "../../bills/ownAccount";
import type { Payment } from "../../bills/readPayment";
import { addPicked } from "../../bills/shrinkImage";
import { useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { alphabetical } from "../../utils/sortOrder";
import { useYearContext } from "../../year/context";
import { useVoucherAPI } from "../_api";
import { Bill, BookEntry, BookType, SimpleVoucher, Twin } from "../_schema";
import { duplicateKey } from "../duplicates";
import { effectOn } from "../effect";
import { evaluateAmount, parseSmartDate, pastNarrations, stepDate, usualBooks } from "../keyboardEntry";
import { rememberBook } from "../lastBook";
import { type SplitPayment, readSplit } from "../split";
import { typedPart, useSplitLines } from "./useSplitLines";
import { useTwin } from "./useTwin";

/** Values a new entry starts with (a copy, a quick entry from search, a shared file, something worked out). */
export type EntryPrefill = {
  /** Said above the form instead of "New entry". */
  title?: string;
  date?: Date;
  secondaryBook?: string | null;
  amount?: number;
  type?: "CR" | "DR";
  particular?: string | null;
  reference?: string | null;
  /** One payment in several books; below zero is taken off it. */
  parts?: { book: string; amount: number }[];
  /** The other company's entry of the one that is copied: the copy goes there too. */
  twin?: Twin | null;
  /** Shared from another app. Empty: it was shared, but did not arrive. */
  files?: File[];
};

export type EntryFormProps = {
  /** The book chosen first. */
  defaultBookId?: string | null;
  prefill?: EntryPrefill;
  /** Set: this entry is edited, instead of a new one made. */
  editing?: SimpleVoucher;
  /** The other entries of the payment `editing` is part of, and itself. */
  parts?: SimpleVoucher[];
  onClose: () => void;
  /** After the last entry, when the form closes: what was saved, and in which book. */
  onSaved?: (saved: { text: string; bookId: string }) => void;
};

export type EntryBook = { id: string; name: string; recordType: string; group?: string; locked?: boolean; balance?: number };
export type EntryProblem = "amount" | "book" | "date" | "linked" | "twin";

const SHOW_DATE = "DD-MM-YY";
const today = () => dayjs().format("YYYY-MM-DD");

/** The last date used, for as long as it is the same day: the next entry usually follows it. */
const lastUsed: { date?: Date; on?: string } = {};
const recentDate = () => (lastUsed.on === today() ? lastUsed.date : undefined);

/** What an entry form knows and does; phones and wide screens only draw it differently. */
export function useEntryForm({ defaultBookId, prefill, editing, parts, onClose, onSaved }: EntryFormProps) {
  const fy = useFYWatch();
  const fyStart = fireDate(fy.fyStart);
  const fyEnd = fireDate(fy.fyEnd);
  const { createSimpleVoucher, updateSimpleVoucher, changeSimpleVoucher, saveSplit, findDuplicateEntry } = useVoucherAPI();
  const { ensureBookEntries, hasEntries } = useYearContext();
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
  /** The entries this form writes over. */
  const [old] = useState<SimpleVoucher[]>(() => (parts && parts.length > 1 ? parts : editing ? [editing] : []));
  const [whole] = useState(() => (old.length > 1 ? readSplit(old) : null));
  const [bookId, setBookId] = useState<string | null>(whole?.book ?? editing?.primaryBook ?? defaultBookId ?? null);
  const [linkedId, setLinkedId] = useState<string | null>(editing?.secondaryBook ?? prefill?.secondaryBook ?? null);
  const [dateText, setDateText] = useState(() => dayjs(firstDate).format(SHOW_DATE));
  const [amountText, setAmountText] = useState(() => String(whole?.total ?? editing?.amount ?? prefill?.amount ?? ""));
  const [type, setType] = useState<"CR" | "DR">(whole?.type ?? editing?.type ?? prefill?.type ?? "CR");
  /** The payment goes to these books instead of one linked book. */
  const split = useSplitLines({ start: (whole?.parts ?? prefill?.parts)?.map(typedPart) ?? null, amountText, bookId, findBook });
  /** The entry that stays when all other books of a payment are taken out. */
  const [staying, setStaying] = useState<string | undefined>(old[0]?.id);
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

  const book = findBook(bookId);
  const linked = findBook(linkedId);
  const date = parseSmartDate(dateText, { fyStart, fyEnd, base: recentDate() ?? firstDate });
  const amount = split.lines ? split.total : evaluateAmount(amountText);

  const all = useMemo(() => [...accounts, ...ledgers], [accounts, ledgers]);
  type Row = Parameters<typeof pastNarrations>[0][number] & Parameters<typeof usualBooks>[0][number] & Parameters<typeof examplesFrom>[0][number];
  const linesOf = (id?: string) => (all.find((row) => row.id === id)?.transactions ?? []) as Row[];
  const bookLines = linesOf(book?.id);
  const linkedLines = linesOf(linked?.id);

  /** What a book stands at once this is saved; null as long as that changes nothing in it. */
  const balanceAfter = ({ id, balance = 0 }: EntryBook) => {
    const first = book && { type, primaryBook: book.id, primaryBookType: book.recordType as BookType };
    const others = split.lines ? split.used : [{ amount, book: linked }];
    const now = others.map((line) => (first && line.amount ? effectOn(id, { ...first, amount: line.amount, secondaryBook: line.book?.id, secondaryBookType: line.book?.recordType as BookType }) : 0));
    const change = now.reduce((sum, value) => sum + value, 0) - old.reduce((sum, entry) => sum + effectOn(id, entry), 0);
    return Math.abs(change) < 0.005 ? null : Math.round((balance + change) * 100) / 100;
  };

  /** The same payment in another company's books; a split one stays in this company. */
  const twin = useTwin({ editing, start: editing?.twin ?? prefill?.twin, book, linked, type, amount, date, rows: linkedLines as unknown as SimpleVoucher[] });
  const alone = !split.lines && old.length < 2;

  // Whether closing by mistake would lose something that was typed or picked.
  const values: EntryValues = { bookId, linkedId, dateText, amountText, type, particular, reference };
  const [start, setStart] = useState(values);
  const changed =
    files.length > 0 || split.changed || twin.changed || (Object.keys(values) as (keyof EntryValues)[]).some((key) => values[key] !== start[key]);

  // A screenshot of a payment fills the boxes nobody has touched.
  const [reading, setReading] = useState(false);
  type Filled = { from: string; payment: Payment; filled: Partial<EntryValues>; before: EntryValues };
  const [picture, setPicture] = useState<Filled | null>(null);
  const looked = useRef(new Map<string, Promise<Payment | null>>());
  /** Taken back by hand: these pictures do not fill the form again. */
  const refused = useRef(new Set<string>());
  const now = useRef({ values, start });
  now.current = { values, start };
  const setValues = (next: Partial<EntryValues>) => {
    if (next.bookId !== undefined) setBookId(next.bookId);
    if (next.linkedId !== undefined) setLinkedId(next.linkedId);
    if (next.dateText !== undefined) setDateText(next.dateText);
    if (next.amountText !== undefined) setAmountText(next.amountText);
    if (next.type !== undefined) setType(next.type);
    if (next.particular !== undefined) setParticular(next.particular);
    if (next.reference !== undefined) setReference(next.reference);
  };
  const clearPicture = () => {
    if (!picture) return;
    refused.current.add(picture.from);
    setValues(takeBack(picture.filled, picture.before, values));
    setPicture(null);
  };
  useEffect(() => {
    // The wrong screenshot was removed: what it said goes with it.
    if (picture) return files.some((item) => item.id === picture.from) ? undefined : clearPicture();
    const image = files.find((item) => item.file.type.startsWith("image/") && !refused.current.has(item.id));
    if (editing || !image || now.current.values.amountText.trim()) return;
    let here = true;
    const look =
      looked.current.get(image.id) ??
      Promise.all([import("../../bills/readPicture"), import("../../bills/readPayment")])
        .then(async ([{ readPicture }, { readPayment }]) => readPayment(await readPicture(image.file)))
        // Without internet the first time, or a picture no browser can open: the form works as before.
        .catch(() => null);
    looked.current.set(image.id, look);
    setReading(true);
    void look.then((payment) => {
      if (!here) return;
      setReading(false);
      if (!payment) return;
      const { values: have, start: first } = now.current;
      const inYear = payment.date && isWithinDays(payment.date, fyStart, fyEnd);
      const filled = fillFromPayment(payment, have, first, {
        own: ownAccount(accounts, payment.account),
        dateText: inYear ? dayjs(payment.date).format(SHOW_DATE) : undefined,
        // The book of a shared picture is only the one used last.
        ownBookPage: !prefill?.files && findBook(have.bookId)?.recordType === "ledger-book",
      });
      setValues(filled);
      setPicture({ from: image.id, payment, filled, before: have });
    });
    return () => {
      here = false;
      setReading(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, picture]);

  // Saving needs both books' entries anyway; read now they also tell what usually goes with them.
  useEffect(() => {
    [book?.id, linked?.id].forEach((id) => id && void ensureBookEntries(id).catch(() => undefined));
  }, [book?.id, linked?.id, ensureBookEntries]);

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

  // The party on the picture tells the other book, once the entries of this one are here.
  const linkedFor = useRef<Payment | null>(null);
  const known = !!book && hasEntries(book.id);
  useEffect(() => {
    if (!picture || linkedId || split.lines || !book || !known || linkedFor.current === picture.payment) return;
    linkedFor.current = picture.payment;
    const { name, upiId, amount: paid = 0 } = picture.payment;
    const line = { id: "picture", date: new Date(), description: [name, upiId].filter(Boolean).join(" "), type, amount: paid };
    const open = books.filter((row) => !row.locked && row.id !== book.id);
    const past = [book, ...accounts.filter((row) => row.id !== book.id)].flatMap((row) => examplesFrom(linesOf(row.id), row.id));
    const found = suggestBooks([line], past, open).picture;
    if (!found) return;
    setLinkedId(found.book);
    setPicture({ ...picture, filled: { ...picture.filled, linkedId: found.book } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, known, linkedId, picture]);

  const lockedPart = whole?.parts.map((part) => findBook(part.book)).find((row) => row?.locked);

  const problems: Record<EntryProblem, string | null> = {
    amount: amount === null ? "Not an amount" : amount <= 0 ? "More than zero" : null,
    book: !book ? "Pick the book" : book.locked ? "This book is locked" : null,
    date: !date
      ? "Not a date. Try 5, 5/4 or 05-04-26"
      : !isWithinDays(date, fyStart, fyEnd)
        ? `Outside FY ${fy.name}`
        : null,
    linked: lockedPart
      ? `${lockedPart.name} is locked. Unlock it to change this payment`
      : split.lines ? split.problem : !linked ? "Pick the other book" : linked.id === book?.id ? "Pick a different book" : null,
    twin: alone ? twin.problem : null,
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
    const note = particular.trim() || undefined;
    // Not touched here: every part keeps the narration it has.
    const sameNote = !!editing && particular === start.particular;
    const others = split.lines
      ? split.used.map((line) => ({ ...line, book: line.book!, amount: line.amount! }))
      : [{ id: staying, book: linked!, amount: amount!, particular: note }];
    const payment: SplitPayment = {
      split: old[0]?.split || uuidv4(),
      date: date!,
      type,
      book: book!.id,
      bookType: book!.recordType as BookType,
      reference: reference.trim() || undefined,
      parts: others.map((line) => ({
        id: line.id,
        book: line.book.id,
        bookType: line.book.recordType as BookType,
        amount: line.amount,
        particular: split.lines && sameNote && line.id ? line.particular : note,
      })),
    };
    const names = Array.from(new Set(others.map((line) => line.book.name))).join(" + ");
    const [first] = others;
    const payload = {
      date: date!,
      amount: amount!,
      type,
      particular: note,
      reference: payment.reference,
      primaryBook: book!.id,
      primaryBookType: book!.recordType as BookType,
      secondaryBook: first.book.id,
      secondaryBookType: first.book.recordType as BookType,
    };
    if (editing) {
      if (!alone) saveSplit(old, payment).catch(reportSaveFailed);
      else if (twin.active) {
        const words = { particular: note, reference: payment.reference };
        twin.save(editing.id, words, (tie) => changeSimpleVoucher(editing, { ...payload, split: undefined, twin: tie })).catch(reportSaveFailed);
      }
      // One whose other parts are gone is an ordinary entry now.
      else updateSimpleVoucher(editing, { ...payload, split: undefined });
      onClose();
      flashBooks([book!.id, ...others.map((line) => line.book.id)]);
      return true;
    }
    setBusy(true);
    let sent: { id: string; bills: Bill[] } | undefined;
    try {
      const entries = others.map((line) => ({
        ...payload,
        amount: Math.abs(line.amount),
        type: line.amount < 0 ? (type === "CR" ? "DR" as const : "CR" as const) : type,
        secondaryBook: line.book.id,
        secondaryBookType: line.book.recordType as BookType,
        name: line.book.name,
      }));
      const key = entries.map(duplicateKey).join(" + ");
      for (const entry of warnedKey.current === key ? [] : entries) {
        if (!(await findDuplicateEntry(entry))) continue;
        warnedKey.current = key;
        throw new APIError(
          `${currency(entry.amount).trim()} with ${entry.name} on ${dayjs(payload.date).format(SHOW_DATE)} is already entered. Save again to add it anyway.`
        );
      }
      sent = await sendFiles();
      if (others.length > 1) await saveSplit([], payment, sent);
      else if (alone && twin.active) {
        const id = sent?.id ?? uuidv4();
        await twin.save(id, { particular: note, reference: payment.reference }, (tie) => createSimpleVoucher({ ...payload, twin: tie }, { id, bills: sent?.bills ?? [] }));
      }
      else await createSimpleVoucher(payload, sent);
      warnedKey.current = null;
      lastUsed.date = payload.date;
      lastUsed.on = today();
      rememberBook(fy.id, payload.primaryBook);
      const own = [book!, first.book].find((row) => row.recordType === "account-book");
      if (picture?.payment.account && own) rememberOwnAccount(picture.payment.account, own.id);
      const text = `${currency(payload.amount).trim()} with ${names}`;
      if (!another) {
        onSaved?.({ text, bookId: payload.primaryBook });
        onClose();
        flashBooks([book!.id, ...others.map((line) => line.book.id)]);
        return true;
      }
      setSaved((prev) => ({ count: (prev?.count ?? 0) + 1, text }));
      const blank = { linkedId: null, dateText: dayjs(payload.date).format(SHOW_DATE), amountText: "", particular: "", reference: "" };
      setStart({ bookId, type, ...blank });
      setLinkedId(blank.linkedId);
      split.reset();
      setStaying(undefined);
      twin.reset();
      setDateText(blank.dateText);
      setAmountText(blank.amountText);
      setParticular(blank.particular);
      setReference(blank.reference);
      setFiles([]);
      setPicture(null);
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
    balanceAfter,
    /** The entries of the chosen book, oldest first; empty until they are read. */
    bookLines: bookLines as unknown as BookEntry[],
    /** The books of a split payment, with what each one gets; null while there is one linked book. */
    lines: split.lines,
    left: split.left,
    split: () => split.split({ bookId: linkedId, id: staying, particular: editing?.particular ?? undefined }),
    /** What a calculator found: the amount, how it came, and what it knows of the books that are not picked yet. */
    take: (sum: number, entry?: { bookId?: string | null; prefill: EntryPrefill } | null) => {
      const { particular: note, parts: shares, type: side, secondaryBook } = entry?.prefill ?? {};
      setAmountText(String(sum));
      if (note && !particular.trim()) setParticular(note);
      if (!book && entry?.bookId) setBookId(entry.bookId);
      if (!linked && secondaryBook && !split.lines) setLinkedId(secondaryBook);
      // Paid or got is said from where the money or the asset is, not from the other book.
      const own = !book || accounts.some((row) => row.id === book.id);
      if (side && (entry?.bookId && book ? book.id === entry.bookId : own)) setType(side);
      if (shares && own && !split.lines && !twin.on) split.fill(shares, { bookId: linkedId, id: staying, particular: editing?.particular ?? undefined });
    },
    setLine: split.setLine,
    addLine: split.addLine,
    removeLine: (key: string) => {
      const last = split.takeOut(key);
      if (!last) return;
      setLinkedId(last.bookId);
      setStaying(last.id ?? staying);
      if (!amountText.trim()) setAmountText(last.amountText);
    },
    /** The same payment in another company; null where it cannot be. */
    twin: alone ? twin : null,
    /** The entry that has the attachments of what is edited. */
    withBills: old.find((entry) => entry.bills?.length) ?? old[0],
    usual,
    date,
    dateText,
    setDateText,
    setDate: (next: Date) => setDateText(dayjs(next).format(SHOW_DATE)),
    shiftDate: (days: number) => setDateText(dayjs(stepDate(date ?? firstDate, days, { fyStart, fyEnd })).format(SHOW_DATE)),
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
    /** A picture is being read for the amount, the party and the day. */
    reading,
    /** What a picture filled in. */
    picture: picture?.payment ?? null,
    /** Takes back what the picture filled in. */
    clearPicture,
    addFiles,
    removeFile,
    firstProblem,
    /** What is wrong with a box, once saving was tried. */
    problem: (key: EntryProblem) => (touched ? problems[key] : null),
    /** Saving was tried. */
    tried: touched,
    error,
    saved,
    busy,
    save,
  };
}

export type EntryForm = ReturnType<typeof useEntryForm>;
