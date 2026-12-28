"use client";

import { useMemo } from "react";
import { useYearNames } from "../company/_api";
import type { Twin } from "./_schema";
import { splitNotes } from "./split";
import { twinNotes } from "./twin";

type Rows = Parameters<typeof splitNotes>[0] extends (infer Row)[] ? (Row & { twin?: Twin | null })[] : never;

/** What to say beside an entry: that it is part of a larger payment, or that another company has it too. */
export function useEntryNotes(rows: Rows): Map<string, string> {
  const names = useYearNames();
  return useMemo(() => new Map([...Array.from(splitNotes(rows)), ...Array.from(twinNotes(rows, names))]), [names, rows]);
}
