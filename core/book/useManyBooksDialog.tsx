"use client";

import { ReactNode, useCallback, useState } from "react";
import { ManyBooksDialog } from "../windows";

/** Ledgers (or accounts) by the dozen: pick a group, paste the names, one per line. */
export function useManyBooksDialog(): { open: (groupId?: string) => void; content: ReactNode } {
  const [state, setState] = useState<{ groupId: string | null; key: number } | null>(null);
  const open = useCallback(
    (groupId?: string) => setState((prev) => ({ groupId: groupId ?? null, key: (prev?.key ?? 0) + 1 })),
    []
  );
  const content = state ? (
    <ManyBooksDialog key={state.key} initialGroup={state.groupId} onClose={() => setState(null)} />
  ) : null;
  return { open, content };
}
