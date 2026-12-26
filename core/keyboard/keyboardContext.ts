"use client";

import { createContext, useContext } from "react";
import type { EntryPrefill } from "../voucher/components/useEntryForm";

export type KeyboardValue = {
  /** False in a locked year: nothing can be entered there. */
  canAddEntry: boolean;
  /** New entry from anywhere; the book of the open page is chosen first. */
  openEntry: (options?: { bookId?: string | null; prefill?: EntryPrefill }) => void;
  openRecurring: () => void;
  openReport: (format?: "pdf" | "excel") => void;
  openShortcuts: () => void;
  /** Book of the page that is open, if a book page is open. */
  currentBookId: string | null;
};

/** Null outside an open year (companies page, a year still loading). */
export const KeyboardContext = createContext<KeyboardValue | null>(null);
export const useKeyboard = () => useContext(KeyboardContext);
