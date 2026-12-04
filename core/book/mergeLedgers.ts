"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import { useAccountAPI, useAccountsList } from "../account";
import { LedgerBook, useLedgerAPI, useLedgersList } from "../ledger";
import { useFYWatch } from "../state";
import { useVoucherAPI, useVouchersList } from "../voucher/_api";
import { useBookEntryAPI } from "../voucher/_book-api";
import { BookEntry, Voucher } from "../voucher/_schema";

type BookRef = {
  primaryBook: string;
  secondaryBook?: string;
};

function mentions(entry: BookRef, bookId: string) {
  return entry.primaryBook === bookId || entry.secondaryBook === bookId;
}

function mentionsBoth(entry: BookRef, left: string, right: string) {
  return mentions(entry, left) && mentions(entry, right);
}

function remapBookId<T extends BookRef>(entry: T, from: string, to: string): T {
  return {
    ...entry,
    primaryBook: entry.primaryBook === from ? to : entry.primaryBook,
    secondaryBook: entry.secondaryBook === from ? to : entry.secondaryBook,
  };
}

function sortEntries(entries: BookEntry[]) {
  return [...entries].sort((left, right) => {
    const byDate =
      fireDate(left.date).getTime() - fireDate(right.date).getTime();
    if (byDate !== 0) {
      return byDate;
    }
    return (left.serial || 0) - (right.serial || 0);
  });
}

export function useMergeLedgers() {
  const fy = useFYWatch();
  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();
  const { transactions } = useVouchersList();
  const { updateAccountState } = useAccountAPI();
  const { getLedgerState, updateLedgerState, deleteLedger } = useLedgerAPI();
  const { getVoucherState, deleteVoucher, updateVoucherState } =
    useVoucherAPI();
  const { recalcBookEntries } = useBookEntryAPI();

  return {
    merge(source: LedgerBook, target: LedgerBook) {
      if (fy.locked) {
        throw new APIError("This year is locked.");
      }
      if (source.id === target.id) {
        throw new APIError("Pick a different ledger to merge into.");
      }
      if (source.locked || target.locked) {
        throw new APIError("Unlock both ledgers before merging.");
      }

      const sourceId = source.id;
      const targetId = target.id;

      const bridgeIds = transactions
        .filter((voucher) => mentionsBoth(voucher, sourceId, targetId))
        .map((voucher) => voucher.id);

      bridgeIds.forEach((id) => {
        const voucher = getVoucherState(id);
        if (voucher) {
          deleteVoucher(voucher);
        }
      });

      transactions
        .filter((voucher) => !bridgeIds.includes(voucher.id))
        .forEach((voucher) => {
          if (!mentions(voucher, sourceId)) {
            return;
          }
          updateVoucherState(voucher.id, (current) =>
            remapBookId(current as Voucher, sourceId, targetId)
          );
        });

      accounts.forEach((account) => {
        if (
          !account.transactions.some((entry) =>
            mentions(entry as BookEntry, sourceId)
          )
        ) {
          return;
        }
        updateAccountState(account.id, (current) => ({
          transactions: (current.transactions as BookEntry[])
            .filter((entry) => !bridgeIds.includes(entry.id))
            .map((entry) =>
              mentions(entry, sourceId)
                ? remapBookId(entry, sourceId, targetId)
                : entry
            ),
        }));
      });

      ledgers.forEach((ledger) => {
        if (ledger.id === sourceId || ledger.id === targetId) {
          return;
        }
        if (
          !ledger.transactions.some((entry) =>
            mentions(entry as BookEntry, sourceId)
          )
        ) {
          return;
        }
        updateLedgerState(ledger.id, (current) => ({
          transactions: (current.transactions as BookEntry[])
            .filter((entry) => !bridgeIds.includes(entry.id))
            .map((entry) =>
              mentions(entry, sourceId)
                ? remapBookId(entry, sourceId, targetId)
                : entry
            ),
        }));
      });

      const sourceNow = getLedgerState(sourceId);
      const targetNow = getLedgerState(targetId);
      const mergedById = new Map<string, BookEntry>();

      (targetNow.transactions as BookEntry[])
        .filter((entry) => !bridgeIds.includes(entry.id))
        .forEach((entry) => {
          mergedById.set(
            entry.id,
            mentions(entry, sourceId)
              ? remapBookId(entry, sourceId, targetId)
              : entry
          );
        });

      (sourceNow.transactions as BookEntry[])
        .filter((entry) => !bridgeIds.includes(entry.id))
        .forEach((entry) => {
          const next = remapBookId(entry, sourceId, targetId);
          if (!mergedById.has(next.id)) {
            mergedById.set(next.id, next);
          }
        });

      recalcBookEntries(
        targetNow,
        sortEntries(Array.from(mergedById.values()))
      );
      deleteLedger(sourceId);
    },
  };
}
