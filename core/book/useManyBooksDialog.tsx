"use client";

import { ReactNode, useCallback, useState } from "react";
import { ManyBooksDialog } from "../windows";

/** Books by the dozen: a line for each, accounts with their opening balances. */
export function useManyBooksDialog(): { open: (groupId?: string) => void; openAccounts: (groupId?: string) => void; content: ReactNode } {
  const [state, setState] = useState<{ accounts: boolean; groupId: string | null; key: number } | null>(null);
  const show = (accounts: boolean) => (groupId?: string) => setState((prev) => ({ accounts, groupId: groupId ?? null, key: (prev?.key ?? 0) + 1 }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const open = useCallback(show(false), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const openAccounts = useCallback(show(true), []);
  return { open, openAccounts, content: state ? <ManyBooksDialog key={state.key} kind={state.accounts ? "account" : "ledger"} initialGroup={state.groupId} onClose={() => setState(null)} /> : null };
}
