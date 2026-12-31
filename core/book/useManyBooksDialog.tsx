"use client";

import { ReactNode, useCallback, useState } from "react";
import { ManyAccountsDialog, ManyBooksDialog } from "../windows";

/** Books by the dozen: ledgers as a list of names in one group, accounts with their opening balances. */
export function useManyBooksDialog(): { open: (groupId?: string) => void; openAccounts: (groupId?: string) => void; content: ReactNode } {
  const [state, setState] = useState<{ accounts: boolean; groupId: string | null; key: number } | null>(null);
  const show = (accounts: boolean) => (groupId?: string) => setState((prev) => ({ accounts, groupId: groupId ?? null, key: (prev?.key ?? 0) + 1 }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const open = useCallback(show(false), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const openAccounts = useCallback(show(true), []);
  const Window = state?.accounts ? ManyAccountsDialog : ManyBooksDialog;
  return { open, openAccounts, content: state ? <Window key={state.key} initialGroup={state.groupId} onClose={() => setState(null)} /> : null };
}
