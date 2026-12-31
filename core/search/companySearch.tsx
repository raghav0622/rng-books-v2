"use client";

import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { currency, fireDateString } from "@/schema-utils";
import {
  AccountBalanceWalletOutlined,
  AccountTreeOutlined,
  Add,
  CalculateOutlined,
  CalendarMonthOutlined,
  FactCheckOutlined,
  EventRepeatOutlined,
  FileDownloadOutlined,
  KeyboardOutlined,
  PostAddOutlined,
  BalanceOutlined,
  MenuBookOutlined,
  MenuBookRounded,
  ReceiptLongOutlined,
  SwapHorizOutlined,
} from "@mui/icons-material";
import { useCallback } from "react";
import { CALCULATOR_NAMES } from "../calculators/names";
import { useKeyboard } from "../keyboard/KeyboardProvider";
import { lastEntryBookId } from "../voucher/lastBook";
import { guessEntryType, matchBooks, parseQuickEntry } from "../voucher/keyboardEntry";
import { useFYWatch } from "../state";
import { balanceColor, money } from "../utils/drcr";
import { alphabetical } from "../utils/sortOrder";
import { SearchItem } from "./SearchPalette";

/** Everything searchable inside one financial year. */
export function useCompanySearchItems(actions: {
  newAccount?: () => void;
  newLedger?: () => void;
  newGroup?: () => void;
  newMany?: () => void;
  newAccounts?: () => void;
}) {
  const fy = useFYWatch();
  const keys = useKeyboard();
  const hasKeyboard = useHasKeyboard();

  return useCallback((): SearchItem[] => {
    /** The shortcut to show under an action, where there is a keyboard. */
    const key = (text: string, otherwise?: string) => (hasKeyboard ? text : otherwise);
    const base = "/company/" + fy.id;
    const bookName = new Map<string, string>();
    fy.accounts.forEach((book) => bookName.set(book.id, book.name));
    fy.ledgers.forEach((book) => bookName.set(book.id, book.name));
    const groupName = new Map(fy.groups.map((group) => [group.id, group.name]));

    const pages: SearchItem[] = [
      { id: "statements", group: "Pages", label: "Statements", sublabel: "Balance sheet and capital account", href: base, icon: <BalanceOutlined /> },
      { id: "accounts", group: "Pages", label: "Accounts", sublabel: "Cash, bank and assets", href: base + "/accounts", icon: <AccountBalanceWalletOutlined /> },
      { id: "transfers", group: "Pages", label: "Account to account", sublabel: "Money moved between your accounts", keywords: "transfer contra cash bank deposit withdraw", href: base + "/accounts/transfers", icon: <SwapHorizOutlined /> },
      { id: "ledgers", group: "Pages", label: "Ledgers", sublabel: "Capital, income and expense", href: base + "/ledgers", icon: <MenuBookOutlined /> },
      { id: "groups", group: "Pages", label: "Groups", href: base + "/groups", icon: <AccountTreeOutlined /> },
      { id: "entries", group: "Pages", label: "Entries", sublabel: "All vouchers of the year", href: base + "/transactions", icon: <ReceiptLongOutlined /> },
      { id: "monthly", group: "Pages", label: "Monthly", sublabel: "Money in and out, compare with last year", keywords: "month compare expense", href: base + "/monthly", icon: <CalendarMonthOutlined /> },
      { id: "check", group: "Pages", label: "Check books", sublabel: "Mistakes and year-end checklist", keywords: "errors audit suspense close year 40a3 269st", href: base + "/check", icon: <FactCheckOutlined /> },
      { id: "calculators", group: "Pages", label: "Calculators", sublabel: "GST, TDS, interest, EMI, cash count and more", keywords: "calculator hisab", href: base + "/calculators", icon: <CalculateOutlined /> },
      { id: "docs", group: "Pages", label: "Help & docs", sublabel: "How the app and Indian accounts work", href: "/docs", icon: <MenuBookRounded /> },
    ];

    const actionItems: SearchItem[] = fy.locked
      ? []
      : [
          keys && { id: "new-entry", group: "Actions", label: "New entry", sublabel: key("N · or type “rent 45000”", "Or type “rent 45000”"), keywords: "create add voucher post payment receipt", onSelect: () => keys.openEntry(), icon: <PostAddOutlined /> },
          keys && { id: "many-entries", group: "Actions", label: "Many entries", sublabel: key("Shift + N · a list, saved together", "A list, saved together"), keywords: "bulk mass multiple batch add create vouchers", onSelect: () => keys.openMany(), icon: <PostAddOutlined /> },
          actions.newAccount && { id: "new-account", group: "Actions", label: "New account", sublabel: key("Shift + A"), keywords: "create add", onSelect: actions.newAccount, icon: <Add /> },
          actions.newLedger && { id: "new-ledger", group: "Actions", label: "New ledger", sublabel: key("Shift + L"), keywords: "create add", onSelect: actions.newLedger, icon: <Add /> },
          actions.newAccounts && { id: "new-accounts", group: "Actions", label: "Many accounts", sublabel: key("Shift + B · with opening balances", "With opening balances"), keywords: "bulk mass multiple add create accounts opening balance", onSelect: actions.newAccounts, icon: <Add /> },
          actions.newMany && { id: "new-many", group: "Actions", label: "Many ledgers", sublabel: key("Shift + M · group and name on each line", "Group and name on each line"), keywords: "bulk mass multiple add create ledgers", onSelect: actions.newMany, icon: <Add /> },
          actions.newGroup && { id: "new-group", group: "Actions", label: "New group", sublabel: key("Shift + G"), keywords: "create add", onSelect: actions.newGroup, icon: <Add /> },
          keys && { id: "monthly-entries", group: "Actions", label: "Repeating entries", sublabel: "Rent, EMI, LIC, school fees", keywords: "monthly recurring repeat emi salary rent lic insurance premium yearly quarterly", onSelect: keys.openRecurring, icon: <EventRepeatOutlined /> },
        ].filter(Boolean) as SearchItem[];
    const reportItems: SearchItem[] = keys
      ? [
          { id: "report-pdf", group: "Actions", label: "Report as PDF", sublabel: key("Shift + P"), keywords: "download print statement balance sheet", onSelect: () => keys.openReport("pdf"), icon: <FileDownloadOutlined /> },
          { id: "report-excel", group: "Actions", label: "Report as Excel", sublabel: "For your CA", keywords: "download xlsx sheet statement", onSelect: () => keys.openReport("excel"), icon: <FileDownloadOutlined /> },
          ...(hasKeyboard ? [{ id: "shortcuts", group: "Actions", label: "Keyboard shortcuts", sublabel: "?", keywords: "keys help hotkeys", onSelect: keys.openShortcuts, icon: <KeyboardOutlined /> }] : []),
        ]
      : [];

    const calculators: SearchItem[] = keys
      ? CALCULATOR_NAMES.map(({ id, name, hint, words }) => ({ id: "calc-" + id, group: "Calculators", label: name, sublabel: hint, keywords: words, onSelect: () => keys.openCalculator(id), icon: <CalculateOutlined /> }))
      : [];

    const accounts: SearchItem[] = alphabetical(fy.accounts).map((book) => ({
      id: book.id,
      group: "Accounts",
      label: book.name,
      sublabel: groupName.get(book.group) ?? "Account",
      right: money(book.balance, "account"),
      rightColor: balanceColor(book.balance),
      href: `${base}/account/${book.id}`,
    }));
    const ledgers: SearchItem[] = alphabetical(fy.ledgers).map((book) => ({
      id: book.id,
      group: "Ledgers",
      label: book.name,
      sublabel: groupName.get(book.group) ?? "Ledger",
      right: money(book.balance, "ledger"),
      rightColor: balanceColor(book.balance),
      href: `${base}/ledger/${book.id}`,
    }));
    const groups: SearchItem[] = alphabetical(fy.groups).map((group) => ({
      id: group.id,
      group: "Groups",
      label: group.name,
      sublabel: group.type === "Account" ? "Balance Sheet group" : "Capital A/c group",
      href: `${base}/${group.type === "Account" ? "accounts" : "ledgers"}`,
      icon: <AccountTreeOutlined />,
    }));

    const entries: SearchItem[] = fy.transactions.map((voucher) => {
      const primary = bookName.get(voucher.primaryBook) ?? (voucher.primaryBookType === "capital" ? "Capital A/c" : "");
      const secondary =
        "secondaryBook" in voucher && voucher.secondaryBook ? bookName.get(voucher.secondaryBook) ?? "" : "";
      const section = voucher.primaryBookType === "account-book" ? "account" : "ledger";
      return {
        id: voucher.id,
        group: "Entries",
        label: voucher.particular || [primary, secondary].filter(Boolean).join(" · ") || "Entry",
        sublabel: `${fireDateString(voucher.date)} · ${[primary, secondary].filter(Boolean).join(" ↔ ")}`,
        keywords: `${voucher.amount} ${currency(voucher.amount)} ${primary} ${secondary} ${voucher.reference ?? ""}`,
        right: currency(voucher.amount),
        icon: <ReceiptLongOutlined />,
        href:
          voucher.primaryBookType === "capital"
            ? base
            : `${base}/${section}/${voucher.primaryBook}`,
      };
    });

    return [...actionItems, ...reportItems, ...pages, ...groups, ...accounts, ...ledgers, ...calculators, ...entries];
  }, [fy, actions.newAccount, actions.newLedger, actions.newGroup, actions.newMany, actions.newAccounts, keys, hasKeyboard]);
}

/**
 * "rent 45000" typed in search: one item per matching book that opens the
 * entry form filled in. The entry goes in the open book, else the last one
 * used; the form asks when neither is known.
 */
export function useQuickEntryItems() {
  const fy = useFYWatch();
  const keys = useKeyboard();

  return useCallback(
    (query: string): SearchItem[] => {
      if (!keys || fy.locked) return [];
      const quick = parseQuickEntry(query);
      if (!quick) return [];
      const books = [...fy.accounts, ...fy.ledgers].filter((book) => !book.locked);
      const primaryId = keys.currentBookId ?? lastEntryBookId(fy.id) ?? null;
      const primary = books.find((book) => book.id === primaryId);
      const amount = currency(quick.amount).trim();
      return matchBooks(books, quick.words).map((linked) => {
        const inBook = primary && primary.id !== linked.id ? primary : undefined;
        const type = guessEntryType(quick.words);
        return {
          id: "quick-" + linked.id,
          group: "Post an entry",
          label: `${amount} with ${linked.name}`,
          sublabel: inBook
            ? `In ${inBook.name} · ${type} · opens the form to check`
            : "Opens the form: pick the book",
          keywords: query,
          icon: <PostAddOutlined />,
          onSelect: () =>
            keys.openEntry({
              bookId: inBook?.id ?? null,
              prefill: { secondaryBook: linked.id, amount: quick.amount, type },
            }),
        };
      });
    },
    [fy, keys]
  );
}
