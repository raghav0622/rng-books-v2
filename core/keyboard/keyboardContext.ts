"use client";

import { createContext, useContext } from "react";
import type { EntryPrefill } from "../voucher/components/useEntryForm";

export type KeyboardValue = {
  /** False in a locked year: nothing can be entered there. */
  canAddEntry: boolean;
  /** New entry from anywhere; the book of the open page is chosen first. */
  openEntry: (options?: { bookId?: string | null; prefill?: EntryPrefill }) => void;
  /** Many entries in one go: all of one book, or (null) each line with its own. The open book when nothing is said. */
  openMany: (bookId?: string | null) => void;
  openRecurring: () => void;
  /** One calculator over the open page; the one used last when none is named. */
  openCalculator: (id?: string) => void;
  openReport: (format?: "pdf" | "excel") => void;
  openShortcuts: () => void;
  /** Book of the page that is open, if a book page is open. */
  currentBookId: string | null;
};

/** Null outside an open year (companies page, a year still loading). */
export const KeyboardContext = createContext<KeyboardValue | null>(null);
export const useKeyboard = () => useContext(KeyboardContext);
