"use client";

import { currency, fireDateString } from "@/schema-utils";
import {
  AccountBalanceWalletOutlined,
  AccountTreeOutlined,
  Add,
  CalendarMonthOutlined,
  InsightsOutlined,
  MenuBookOutlined,
  MenuBookRounded,
  ReceiptLongOutlined,
} from "@mui/icons-material";
import { useCallback } from "react";
import { useFYWatch } from "../state";
import { balanceColor, money } from "../utils/drcr";
import { alphabetical } from "../utils/sortOrder";
import { SearchItem } from "./SearchPalette";

/** Everything searchable inside one financial year. */
export function useCompanySearchItems(actions: {
  newAccount?: () => void;
  newLedger?: () => void;
  newGroup?: () => void;
}) {
  const fy = useFYWatch();

  return useCallback((): SearchItem[] => {
    const base = "/company/" + fy.id;
    const bookName = new Map<string, string>();
    fy.accounts.forEach((book) => bookName.set(book.id, book.name));
    fy.ledgers.forEach((book) => bookName.set(book.id, book.name));
    const groupName = new Map(fy.groups.map((group) => [group.id, group.name]));

    const pages: SearchItem[] = [
      { id: "statements", group: "Pages", label: "Statements", sublabel: "Balance sheet and capital account", href: base, icon: <InsightsOutlined /> },
      { id: "accounts", group: "Pages", label: "Accounts", sublabel: "Cash, bank and assets", href: base + "/accounts", icon: <AccountBalanceWalletOutlined /> },
      { id: "ledgers", group: "Pages", label: "Ledgers", sublabel: "Capital, income and expense", href: base + "/ledgers", icon: <MenuBookOutlined /> },
      { id: "groups", group: "Pages", label: "Groups", href: base + "/groups", icon: <AccountTreeOutlined /> },
      { id: "entries", group: "Pages", label: "Entries", sublabel: "All vouchers of the year", href: base + "/transactions", icon: <ReceiptLongOutlined /> },
      { id: "monthly", group: "Pages", label: "Monthly", sublabel: "Money in and out, compare with last year", keywords: "month compare expense", href: base + "/monthly", icon: <CalendarMonthOutlined /> },
      { id: "docs", group: "Pages", label: "Help & docs", sublabel: "How the app and Indian accounts work", href: "/docs", icon: <MenuBookRounded /> },
    ];

    const actionItems: SearchItem[] = fy.locked
      ? []
      : [
          actions.newAccount && { id: "new-account", group: "Actions", label: "New account", sublabel: "Shift + A", keywords: "create add", onSelect: actions.newAccount, icon: <Add /> },
          actions.newLedger && { id: "new-ledger", group: "Actions", label: "New ledger", sublabel: "Shift + L", keywords: "create add", onSelect: actions.newLedger, icon: <Add /> },
          actions.newGroup && { id: "new-group", group: "Actions", label: "New group", sublabel: "Shift + G", keywords: "create add", onSelect: actions.newGroup, icon: <Add /> },
        ].filter(Boolean) as SearchItem[];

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
        keywords: `${voucher.amount} ${currency(voucher.amount)} ${primary} ${secondary}`,
        right: currency(voucher.amount),
        icon: <ReceiptLongOutlined />,
        href:
          voucher.primaryBookType === "capital"
            ? base
            : `${base}/${section}/${voucher.primaryBook}`,
      };
    });

    return [...actionItems, ...pages, ...groups, ...accounts, ...ledgers, ...entries];
  }, [fy, actions.newAccount, actions.newLedger, actions.newGroup]);
}
