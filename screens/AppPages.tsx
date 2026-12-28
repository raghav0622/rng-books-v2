"use client";

import { usePathname } from "@/core/navigation/address";
import { fetchAll, fetchWindows, ownFile } from "@/core/navigation/ownFile";
import { type Place, readPlace, type Section } from "@/core/navigation/place";
import { usePageShown } from "@/core/navigation/pageShown";
import { Waiting } from "@/core/navigation/starting";
import { Suspense, useDeferredValue, useEffect, useMemo } from "react";

const Companies = ownFile(() => import("./Companies"));
const Docs = ownFile(() => import("./Docs"));
const NotFound = ownFile(() => import("./NotFound"));
const YearShell = ownFile(() => import("./year/YearShell"));
const SECTIONS: Record<Section, ReturnType<typeof ownFile<object>>> = {
  statements: ownFile(() => import("./year/Statements")),
  accounts: ownFile(() => import("./year/Accounts")),
  transfers: ownFile(() => import("./year/Transfers")),
  ledgers: ownFile(() => import("./year/Ledgers")),
  groups: ownFile(() => import("./year/Groups")),
  transactions: ownFile(() => import("./year/Entries")),
  monthly: ownFile(() => import("./year/Monthly")),
  check: ownFile(() => import("./year/CheckBooks")),
  calculators: ownFile(() => import("./year/Calculators")),
};
const BOOKS = { account: ownFile(() => import("./year/AccountBook")), ledger: ownFile(() => import("./year/LedgerBook")) };

const filesOf = (place: Place) =>
  place.page === "year" ? [YearShell, SECTIONS[place.section]]
  : place.page === "book" ? [YearShell, BOOKS[place.kind]]
  : [place.page === "companies" ? Companies : place.page === "docs" ? Docs : NotFound];

// The first page's own files start to load while sign-in is still being read.
if (typeof window !== "undefined") fetchAll(filesOf(readPlace(window.location.pathname)));

function Page({ place }: { place: Place }) {
  if (place.page === "companies") return <Companies />;
  if (place.page === "docs") return <Docs />;
  if (place.page === "unknown") return <NotFound />;
  const Section = place.page === "year" ? SECTIONS[place.section] : null;
  const Book = place.page === "book" ? BOOKS[place.kind] : null;
  return (
    // One shell for the whole year: its books stay in memory from page to page.
    <YearShell key={place.yearId} yearId={place.yearId}>
      {Section ? <Section key={place.page === "year" ? place.section : ""} /> : null}
      {Book && place.page === "book" ? <Book key={place.bookId} bookId={place.bookId} /> : null}
    </YearShell>
  );
}

/** Shows the page the address means. The menu follows a press at once; the page itself comes right behind. */
export default function AppPages() {
  const pathname = usePathname();
  const shown = useDeferredValue(pathname);
  usePageShown(shown);

  // The windows' and the other pages' files, once this page is on the screen.
  useEffect(() => {
    const all = () => {
      fetchWindows();
      fetchAll([Companies, YearShell, ...Object.values(SECTIONS), ...Object.values(BOOKS), Docs]);
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(all, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(all, 1500);
    return () => clearTimeout(id);
  }, []);

  return useMemo(
    () => (
      <Suspense fallback={shown === "/docs" ? null : <Waiting />}>
        <Page place={readPlace(shown)} />
      </Suspense>
    ),
    [shown]
  );
}
