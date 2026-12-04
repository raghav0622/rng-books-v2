"use client";

import { APIError } from "@/rng-resource";
import { fireDate, toFirestorePayload } from "@/schema-utils";
import { getDoc, setDoc, updateDoc } from "firebase/firestore";
import { v4 as uuidv4 } from "uuid";
import { AccountBook } from "../account";
import { Company } from "../company";
import { createFYLinkData, useLinkFYToCompany } from "../company-fy-link";
import {
  Group,
  isBuiltinGroupId,
  makeBuiltinGroups,
  normalizeGroups,
} from "../group";
import { LedgerBook } from "../ledger";
import { useCompanyResource, useFYResource } from "../resources";
import { buildCapitalVoucher } from "../voucher/capital";
import { CreateFYPayload, FY } from "./_schema";

/** Balance Sheet + Capital A/c only — all other groups are user-created. */
export const InitalGroups = (): Pick<FY, "groupIds" | "groups"> => {
  const groups = makeBuiltinGroups();
  return {
    groups,
    groupIds: groups.map((group) => group.id),
  };
};

export const useCreateFY = () => {
  const { getRef } = useFYResource();
  const link = useLinkFYToCompany();

  return async (payload: CreateFYPayload, company: Company): Promise<FY> => {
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

    await setDoc(ref, finalPayload);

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
  const opening = openingEntry(book, fyStart);
  const next = {
    ...book,
    locked: false,
    balance: opening ? opening.entry.nextBalance : 0,
    transactionCount: opening ? 1 : 0,
    transactions: opening ? [opening.entry] : [],
  } as T;

  if (opening) {
    next.lastTransactionDate = fyStart;
  } else {
    delete next.lastTransactionDate;
  }

  return { book: next, voucher: opening ? opening.voucher : null };
}

function openingEntry(
  book: AccountBook | LedgerBook,
  date: Date
): {
  voucher: Record<string, unknown>;
  entry: Record<string, unknown> & { nextBalance: number };
} | null {
  const rows = book.transactions || [];
  const last = rows[rows.length - 1] as { nextBalance?: number } | undefined;
  const balance =
    last && typeof last.nextBalance === "number"
      ? last.nextBalance
      : book.balance || 0;
  if (!balance) {
    return null;
  }

  const type = balance > 0 ? "CR" : "DR";
  const amount = Math.abs(balance);
  const voucher = {
    id: uuidv4(),
    date,
    amount,
    particular: "Balance carried forward",
    type,
    primaryBook: book.id,
    primaryBookType: book.recordType,
    transacionCategory: "open",
  };
  return {
    voucher,
    entry: {
      ...voucher,
      serial: 1,
      prevBalance: 0,
      nextBalance: type === "CR" ? amount : -amount,
    },
  };
}

export const useCarryForwardYear = () => {
  const { getRef } = useFYResource();
  const { getRef: getCompanyRef } = useCompanyResource();

  return async (company: Company): Promise<FY> => {
    const companySnap = await getDoc(getCompanyRef(company.id));
    if (!companySnap.exists()) {
      throw new APIError("The company could not be read.");
    }
    const storedCompany = companySnap.data() as Company;
    const years = [...(storedCompany.fy ?? [])].sort(
      (left, right) =>
        fireDate(left.fyEnd).getTime() - fireDate(right.fyEnd).getTime()
    );
    const latest = years[years.length - 1];
    if (!latest) {
      throw new APIError("Add a year before carrying balances forward.");
    }

    const previousSnap = await getDoc(getRef(latest.id));
    if (!previousSnap.exists()) {
      throw new APIError("The previous year could not be read.");
    }
    const previous = previousSnap.data() as FY;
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
    if (
      existingNext.exists() &&
      (existingNext.data() as FY).companyId !== storedCompany.id
    ) {
      throw new APIError("The next year already exists.");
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

    const nextYear = {
      id,
      companyId: storedCompany.id,
      userId: storedCompany.userId,
      name: `${startYear.toString()}-${(startYear + 1).toString().slice(-2)}`,
      fyStart,
      fyEnd,
      locked: false,
      capitalBackForward,
      capitalCarryFoward: capitalBackForward,
      accounts,
      accountsIds: accounts.map((account) => account.id),
      ledgers,
      ledgersIds: ledgers.map((ledger) => ledger.id),
      groups,
      groupIds: groups.map((group) => group.id),
      transactions: vouchers,
      transactionIds: vouchers.map((voucher) => voucher.id as string),
    } as FY;

    await setDoc(nextRef, toFirestorePayload(nextYear));
    await updateDoc(getRef(previous.id), {
      locked: true,
      transactions: toFirestorePayload(previousTransactions),
      transactionIds: previousTransactions.map((voucher) => voucher.id),
    });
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
