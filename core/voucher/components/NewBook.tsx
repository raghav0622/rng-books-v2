"use client";

import { useCreateAccountModal } from "@/core/account/components/CreateAccountModal";
import { useCreateLedgerModal } from "@/core/ledger/components/CreateLedgerModal";
import { YearProvider } from "@/core/year/context";
import { useEffect, useRef, useState } from "react";
import type { EntryBook } from "./useEntryForm";

export type BookKind = "ledger" | "account";
type Wanted = { name: string; onCreated: (book: EntryBook) => void };

function NewLedger({ name, onCreated }: Wanted) {
  const { open, content } = useCreateLedgerModal({ name, onCreated });
  const start = useRef(open);
  useEffect(() => start.current(), []);
  return <>{content}</>;
}
function NewAccount({ name, onCreated }: Wanted) {
  const { open, content } = useCreateAccountModal({ name, onCreated });
  const start = useRef(open);
  useEffect(() => start.current(), []);
  return <>{content}</>;
}

/** The form for a book that is not there yet; it opens as soon as it is shown. */
export function NewBook({ kind, ...wanted }: Wanted & { kind: BookKind }) {
  return kind === "account" ? <NewAccount {...wanted} /> : <NewLedger {...wanted} />;
}

export type AskForBook = (wanted: Wanted & { kind: BookKind; /** Another company's year. */ yearId?: string | null }) => void;

/** For a form: makes a book its lists do not have, without leaving the entry. */
export function useNewBook(): { ask: AskForBook; window: React.ReactNode } {
  const [asked, setAsked] = useState<(Parameters<AskForBook>[0] & { key: number }) | null>(null);
  const form = asked ? (
    <NewBook
      key={asked.key}
      kind={asked.kind}
      name={asked.name}
      // Its window closes first: the focus must not go back to it.
      onCreated={(book) => setTimeout(() => asked.onCreated(book), 120)}
    />
  ) : null;
  return {
    ask: (wanted) => setAsked((prev) => ({ ...wanted, key: (prev?.key ?? 0) + 1 })),
    window: asked?.yearId ? <YearProvider fyId={asked.yearId}>{form}</YearProvider> : form,
  };
}
