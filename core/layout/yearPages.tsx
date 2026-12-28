import { AccountBalanceWalletOutlined, AccountTreeOutlined, BalanceOutlined, CalculateOutlined, CalendarMonthOutlined, FactCheckOutlined, MenuBookOutlined, ReceiptLongOutlined } from "@mui/icons-material";
import type { ReactNode } from "react";
import type { Section } from "../navigation/place";

/** The pages of a year in the order of its menu; `path` follows the year's address. The phone's bar has the first five. */
export const YEAR_PAGES: { label: string; section: Section; path: string; icon: ReactNode }[] = [
  { label: "Statements", section: "statements", path: "", icon: <BalanceOutlined /> },
  { label: "Accounts", section: "accounts", path: "/accounts", icon: <AccountBalanceWalletOutlined /> },
  { label: "Ledgers", section: "ledgers", path: "/ledgers", icon: <MenuBookOutlined /> },
  { label: "Groups", section: "groups", path: "/groups", icon: <AccountTreeOutlined /> },
  { label: "Entries", section: "transactions", path: "/transactions", icon: <ReceiptLongOutlined /> },
  { label: "Monthly", section: "monthly", path: "/monthly", icon: <CalendarMonthOutlined /> },
  { label: "Check books", section: "check", path: "/check", icon: <FactCheckOutlined /> },
  { label: "Calculators", section: "calculators", path: "/calculators", icon: <CalculateOutlined /> },
];
