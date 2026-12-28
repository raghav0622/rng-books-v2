"use client";

import { APIError } from "@/rng-resource";
import { fireDate, toFirestorePayload } from "@/schema-utils";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { useFirestore } from "@/core/firebase";
import { AccountBook } from "../account";
import { openingEntryForBook } from "./opening-entry";
import { Company } from "../company";
import { createFYLinkData, useLinkFYToCompany } from "../company-fy-link";
import {
  Group,
  isBuiltinGroupId,
  makeBuiltinGroups,
  normalizeGroups,
} from "../group";
import { LedgerBook } from "../ledger";
import { useCurrentUserStrict } from "../auth";
import { assertDocOwnedByUser, docOwnedByUser } from "../ownership";
import { useCompanyResource, useFYResource } from "../resources";
import { buildCapitalVoucher } from "../voucher/capital";
import { newStamp } from "../year/draft";
import { commitOps, syncFullYear, voucherDocData, yearCollection } from "../year/io";
import type { Voucher } from "../voucher/_schema";
import { withSave } from "../year/saves";
import { needAllSent } from "../year/sessions";
import { FyHeader } from "../year/types";
import { assertLockedForNext } from "./yearLock";
import { ensureSplitYear, loadSplitYearAsFy } from "../year/migrate";
import { CreateFYPayload, FY } from "./_schema";
import { makeDefaultGroups } from "../group/defaults";

/** Balance Sheet + Capital A/c, plus the standard Indian heads under them. */
export const InitalGroups = (): Pick<FY, "groupIds" | "groups"> => {
  const groups = [...makeBuiltinGroups(), ...makeDefaultGroups()];
  return {
    groups,
    groupIds: groups.map((group) => group.id),
  };
};

export const useCreateFY = () => {
  const { getRef } = useFYResource();
  const link = useLinkFYToCompany();
  const db = useFirestore();
  const { id: userId } = useCurrentUserStrict();

  return async (payload: CreateFYPayload, company: Company): Promise<FY> => {
    assertDocOwnedByUser(company.userId, userId);
    const { startYear, capitalBackForward } = payload;

    const id = `${company.name.replace(/ /g, "_")}_${startYear.toString()}_${(
      startYear + 1
    )
      .toString()
      .slice(-2)}`.toLocaleLowerCase();

    const ref = getRef(id);

    const fyStart = new Date(startYear, 3, 1);
    const fyEnd = new Date(startYear + 1, 2, 31);
    const openingCapital =
      capitalBackForward && Number.isFinite(capitalBackForward)
        ? [
            buildCapitalVoucher({
              category: "open",
              signedAmount: capitalBackForward,
              date: fyStart,
              particular: "Opening capital",
            }),
          ]
        : [];

    const finalPayload = {
      id,
      companyId: company.id,
      userId: company.userId,

      name: `${startYear.toString()}-${(startYear + 1).toString().slice(-2)}`,

      fyStart,
      fyEnd,

      capitalBackForward: capitalBackForward || 0,
      capitalCarryFoward: capitalBackForward || 0,
      capitalWatch: [],

      accounts: [],
      accountsIds: [],

      ledgers: [],
      ledgersIds: [],

      ...InitalGroups(),

      transactionIds: openingCapital.map((voucher) => voucher.id),
      transactions: openingCapital,
    } as FY;

    await syncFullYear(db, finalPayload);

    await link(finalPayload);

    return finalPayload;
  };
};

function carriedGroup(group: Group): Group {
  return {
    ...group,
    editable: !isBuiltinGroupId(group.id),
    balance: 0,
    watch: [],
  };
}

function migrateBook<T extends AccountBook | LedgerBook>(
  book: T,
  fyStart: Date
): { book: T; voucher: Record<string, unknown> | null } {
  const opening = openingEntryForBook(book, fyStart);
  const next = {
    ...book,
    locked: false,
    balance: opening ? opening.entry.nextBalance : 0,
    transactionCount: opening ? 1 : 0,
    transactions: opening ? [opening.entry] : [],
    entriesStamp: newStamp(),
  } as T;

  if (opening) {
    next.lastTransactionDate = fyStart;
  } else {
    delete next.lastTransactionDate;
  }

  return { book: next, voucher: opening ? opening.voucher : null };
}

export const useCarryForwardYear = () => {
  const { getRef } = useFYResource();
  const { getRef: getCompanyRef } = useCompanyResource();
  const db = useFirestore();
  const { id: userId } = useCurrentUserStrict();

  return async (company: Company): Promise<FY> => {
    assertDocOwnedByUser(company.userId, userId);
    await needAllSent(userId, db);
    const companySnap = await getDoc(getCompanyRef(company.id));
    if (!companySnap.exists()) {
      throw new APIError("The company could not be read.");
    }
    const storedCompany = companySnap.data() as Company;
    assertDocOwnedByUser(storedCompany.userId, userId);
    const years = [...(storedCompany.fy ?? [])].sort(
      (left, right) =>
        fireDate(left.fyEnd).getTime() - fireDate(right.fyEnd).getTime()
    );
    const latest = years[years.length - 1];
    if (!latest) {
      throw new APIError("Add a year before carrying balances forward.");
    }

    const readable = await ensureSplitYear(db, latest.id, storedCompany.userId);
    if (!readable) {
      throw new APIError("The previous year could not be read.");
    }
    const previous = await loadSplitYearAsFy(db, latest.id, storedCompany.userId);
    if (!previous) {
      throw new APIError("The previous year could not be read.");
    }
    assertLockedForNext(previous);
    const startYear = fireDate(previous.fyStart).getFullYear() + 1;
    const id = `${storedCompany.name.replace(/ /g, "_")}_${startYear.toString()}_${(
      startYear + 1
    )
      .toString()
      .slice(-2)}`.toLocaleLowerCase();

    if (years.some((year) => year.id === id)) {
      throw new APIError("The next year already exists.");
    }
    const nextRef = getRef(id);
    const existingNext = await getDoc(nextRef);
    if (existingNext.exists()) {
      const existing = existingNext.data() as FY;
      if (
        existing.companyId !== storedCompany.id ||
        !docOwnedByUser(existing.userId, storedCompany.userId)
      ) {
        throw new APIError("The next year already exists.");
      }
    }

    const fyStart = new Date(startYear, 3, 1);
    const fyEnd = new Date(startYear + 1, 2, 31);
    const vouchers: Record<string, unknown>[] = [];

    const accounts = (previous.accounts || []).map((account) => {
      const migrated = migrateBook(account, fyStart);
      if (migrated.voucher) {
        vouchers.push(migrated.voucher);
      }
      return migrated.book;
    });

    const ledgers = (previous.ledgers || []).map((ledger) => {
      const migrated = migrateBook(ledger, fyStart);
      if (migrated.voucher) {
        vouchers.push(migrated.voucher);
      }
      return migrated.book;
    });

    const groups = normalizeGroups(
      previous.groups?.length ? previous.groups : InitalGroups().groups
    ).map(carriedGroup);

    const capitalBackForward = previous.capitalBackForward || 0;
    const ledgerClosing = (previous.ledgers || []).reduce(
      (sum, ledger) => sum + (ledger.balance || 0),
      0
    );
    const capitalClosing = capitalBackForward + ledgerClosing;

    if (capitalBackForward) {
      vouchers.push(
        buildCapitalVoucher({
          category: "open",
          signedAmount: capitalBackForward,
          date: fyStart,
          particular: "Opening capital",
        })
      );
    }

    const capitalClose = capitalClosing
      ? buildCapitalVoucher({
          category: "close",
          signedAmount: capitalClosing,
          date: fireDate(previous.fyEnd),
          particular: "Capital carried forward",
        })
      : null;

    const priorWithoutClose = (previous.transactions || []).filter(
      (voucher) =>
        !(
          voucher.primaryBookType === "capital" &&
          voucher.transacionCategory === "close"
        )
    );
    const priorHasCapitalOpen = priorWithoutClose.some(
      (voucher) =>
        voucher.primaryBookType === "capital" &&
        voucher.transacionCategory === "open"
    );
    const previousTransactions = [
      ...priorWithoutClose,
      ...(!priorHasCapitalOpen && capitalBackForward
        ? [
            buildCapitalVoucher({
              category: "open",
              signedAmount: capitalBackForward,
              date: fireDate(previous.fyStart),
              particular: "Opening capital",
            }),
          ]
        : []),
      ...(capitalClose ? [capitalClose] : []),
    ];

    const ledgerOpeningBalance = ledgers.reduce(
      (sum, ledger) => sum + (ledger.balance || 0),
      0
    );

    const nextYear = {
      id,
      companyId: storedCompany.id,
      userId: storedCompany.userId,
      name: `${startYear.toString()}-${(startYear + 1).toString().slice(-2)}`,
      fyStart,
      fyEnd,
      locked: false,
      capitalBackForward,
      capitalCarryFoward: capitalBackForward + ledgerOpeningBalance,
      accounts,
      accountsIds: accounts.map((account) => account.id),
      ledgers,
      ledgersIds: ledgers.map((ledger) => ledger.id),
      groups,
      groupIds: groups.map((group) => group.id),
      transactions: vouchers,
      transactionIds: vouchers.map((voucher) => voucher.id as string),
    } as FY;

    await syncFullYear(db, nextYear);
    // The old year only gets its capital closing; its books are not written again.
    const before = new Set((previous.transactions || []).map((voucher) => voucher.id));
    const after = new Set(previousTransactions.map((voucher) => voucher.id as string));
    const { revision, saves } = withSave(previous as Pick<FyHeader, "revision" | "saves">, { id: newStamp(), books: [], groups: [] });
    const voucherDoc = (voucherId: string) => doc(yearCollection(db, previous.id, "vouchers"), voucherId);
    await commitOps(db, [
      { kind: "merge", ref: getRef(previous.id), data: { transactionIds: Array.from(after), revision, saves } },
      ...previousTransactions
        .filter((voucher) => !before.has(voucher.id as string))
        .map((voucher) => ({ kind: "set" as const, ref: voucherDoc(voucher.id as string), data: voucherDocData(voucher as Voucher, storedCompany.userId, previous.id) })),
      ...Array.from(before)
        .filter((voucherId) => !after.has(voucherId))
        .map((voucherId) => ({ kind: "delete" as const, ref: voucherDoc(voucherId) })),
    ]);
    await updateDoc(getCompanyRef(storedCompany.id), {
      fy: [
        ...(storedCompany.fy ?? []).map((year) =>
          year.id === latest.id ? { ...year, locked: true } : year
        ),
        createFYLinkData(nextYear),
      ],
    });

    return nextYear;
  };
};
