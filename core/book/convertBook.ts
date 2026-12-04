"use client";

import { APIError } from "@/rng-resource";
import { fireDate } from "@/schema-utils";
import {
  AccountBook,
  AccountsIdAtom,
  useAccountAPI,
  useAccountsList,
} from "../account";
import {
  LedgerBook,
  LedgersIdAtom,
  useLedgerAPI,
  useLedgersList,
} from "../ledger";
import { useFYWatch } from "../state";
import { useIdsStateAPI } from "../utils";
import { useVoucherAPI, useVouchersList } from "../voucher/_api";
import { BookEntry, BookType, Voucher } from "../voucher/_schema";

type BookRef = {
  primaryBook: string;
  primaryBookType: string;
  secondaryBook?: string;
  secondaryBookType?: string;
};

function retagBookTypes<T extends BookRef>(
  entry: T,
  bookId: string,
  nextType: BookType
): T {
  return {
    ...entry,
    primaryBookType:
      entry.primaryBook === bookId ? nextType : entry.primaryBookType,
    secondaryBookType:
      entry.secondaryBook === bookId ? nextType : entry.secondaryBookType,
  };
}

function mentionsBook(entry: BookRef, bookId: string) {
  return entry.primaryBook === bookId || entry.secondaryBook === bookId;
}

export function useConvertBook() {
  const fy = useFYWatch();
  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();
  const { transactions } = useVouchersList();
  const { setAccountState, deleteAccount, updateAccountState } =
    useAccountAPI();
  const { setLedgerState, deleteLedger, updateLedgerState } = useLedgerAPI();
  const { addID: addAccountId } = useIdsStateAPI(AccountsIdAtom);
  const { addID: addLedgerId } = useIdsStateAPI(LedgersIdAtom);
  const { updateVoucherState } = useVoucherAPI();

  const retagEverywhere = (bookId: string, nextType: BookType) => {
    transactions.forEach((voucher) => {
      if (!mentionsBook(voucher, bookId)) {
        return;
      }
      updateVoucherState(voucher.id, (current) =>
        retagBookTypes(current as Voucher, bookId, nextType)
      );
    });

    accounts.forEach((account) => {
      if (
        account.id === bookId ||
        !account.transactions.some((entry) =>
          mentionsBook(entry as BookEntry, bookId)
        )
      ) {
        return;
      }
      updateAccountState(account.id, (current) => ({
        transactions: (current.transactions as BookEntry[]).map((entry) =>
          mentionsBook(entry, bookId)
            ? retagBookTypes(entry, bookId, nextType)
            : entry
        ),
      }));
    });

    ledgers.forEach((ledger) => {
      if (
        ledger.id === bookId ||
        !ledger.transactions.some((entry) =>
          mentionsBook(entry as BookEntry, bookId)
        )
      ) {
        return;
      }
      updateLedgerState(ledger.id, (current) => ({
        transactions: (current.transactions as BookEntry[]).map((entry) =>
          mentionsBook(entry, bookId)
            ? retagBookTypes(entry, bookId, nextType)
            : entry
        ),
      }));
    });
  };

  return {
    toAccount(
      ledger: LedgerBook,
      group: string,
      bank?: { accountNumber: string; ifscCode: string }
    ) {
      if (accounts.some((account) => account.name === ledger.name)) {
        throw new APIError("An account with this name already exists.");
      }

      const accountNumber = bank?.accountNumber.trim() ?? "";
      const ifscCode = bank?.ifscCode.trim() ?? "";
      if (
        accountNumber &&
        accounts.some(
          (account) =>
            !!account.accountNumber && account.accountNumber === accountNumber
        )
      ) {
        throw new APIError("Account Number must be unique.");
      }

      const nextType: BookType = "account-book";
      retagEverywhere(ledger.id, nextType);

      setAccountState(ledger.id, {
        id: ledger.id,
        name: ledger.name,
        description: ledger.description,
        group,
        recordType: "account-book",
        balance: ledger.balance,
        locked: ledger.locked,
        transactionCount: ledger.transactionCount,
        transactions: (ledger.transactions as BookEntry[]).map((entry) =>
          retagBookTypes(entry, ledger.id, nextType)
        ),
        lastTransactionDate: ledger.lastTransactionDate,
        open: true,
        openDate: fireDate(fy.fyStart),
        closeDate: undefined,
        accountNumber: accountNumber || undefined,
        ifscCode: ifscCode || undefined,
      } as AccountBook);
      addAccountId(ledger.id);
      deleteLedger(ledger.id);
    },
    toLedger(account: AccountBook, group: string) {
      if (ledgers.some((ledger) => ledger.name === account.name)) {
        throw new APIError("A ledger with this name already exists.");
      }

      const nextType: BookType = "ledger-book";
      retagEverywhere(account.id, nextType);

      setLedgerState(account.id, {
        id: account.id,
        name: account.name,
        description: account.description,
        group,
        recordType: "ledger-book",
        balance: account.balance,
        locked: account.locked,
        transactionCount: account.transactionCount,
        transactions: (account.transactions as BookEntry[]).map((entry) =>
          retagBookTypes(entry, account.id, nextType)
        ),
        lastTransactionDate: account.lastTransactionDate,
      } as LedgerBook);
      addLedgerId(account.id);
      deleteAccount(account.id);
    },
  };
}
