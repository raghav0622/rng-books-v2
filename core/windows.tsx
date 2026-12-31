"use client";

import { windowFile } from "./navigation/ownFile";

/** The larger windows, each in a file of its own, so no page has to bring them in before it shows. */
export const EntryDialog = windowFile(() => import("./voucher/components/EntryDialog").then((file) => file.EntryDialog));
export const ManyEntriesDialog = windowFile(() => import("./voucher/components/ManyEntriesDialog").then((file) => file.ManyEntriesDialog));
export const MassEditDialog = windowFile(() => import("./voucher/components/MassEditDialog").then((file) => file.MassEditDialog));
export const HistoryDialog = windowFile(() => import("./voucher/components/HistoryDialog").then((file) => file.HistoryDialog));
export const BillsDialog = windowFile(() => import("./bills/BillsDialog").then((file) => file.BillsDialog));
export const RecurringDialog = windowFile(() => import("./recurring/RecurringDialog").then((file) => file.RecurringDialog));
export const InterestDialog = windowFile(() => import("./interest/InterestDialog").then((file) => file.InterestDialog));
export const CalculatorDialog = windowFile(() => import("./calculators/CalculatorDialog").then((file) => file.CalculatorDialog));
export const ConfirmationDialog = windowFile(() => import("./letters/ConfirmationDialog").then((file) => file.ConfirmationDialog));
export const ManyAccountsDialog = windowFile(() => import("./book/ManyAccountsDialog").then((file) => file.ManyAccountsDialog));
export const ManyBooksDialog = windowFile(() => import("./book/ManyBooksDialog").then((file) => file.ManyBooksDialog));
export const ShortcutsHelp = windowFile(() => import("./keyboard/ShortcutsHelp").then((file) => file.ShortcutsHelp));
export const AppLockDialog = windowFile(() => import("./lock/AppLockDialog").then((file) => file.AppLockDialog));
export const NotificationsDialog = windowFile(() => import("./pwa/NotificationsDialog").then((file) => file.NotificationsDialog));
