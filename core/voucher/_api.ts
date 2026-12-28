"use client";

import { reportSaveFailed } from "@/core/year/saveFailed";
import { useYearContext } from "../year/context";
import {
  bookIdsForSimplePayload,
  bookIdsForVoucher,
} from "../year/mutate-preload";
import { useVouchersWatch } from "../year/hooks";
import { findDuplicate } from "./duplicates";
import { type SplitPayment, writeSplit } from "./split";
import {
  Bill,
  NewSimpleVoucerPayload,
  NewSpecialVoucerPayload,
  SimpleVoucher,
  SpecialVoucher,
  UpdateSimpleVoucher,
  UpdateSpecialVoucher,
  Voucher,
} from "./_schema";

export const useVouchersList = () => useVouchersWatch();

export const useVoucherAPI = () => {
  const { mutate, getVoucher, ensureBookEntries, snapshotFy } = useYearContext();

  const getVoucherState = (id: string): Voucher | undefined => getVoucher(id);

  /** An entry already in the books with the same day, amount, books and side. */
  const findDuplicateEntry = async (payload: NewSimpleVoucerPayload) => {
    // Saving needs this book's entries anyway, so this adds no extra read.
    await ensureBookEntries(payload.primaryBook);
    const fy = snapshotFy();
    const book = [...(fy?.accounts ?? []), ...(fy?.ledgers ?? [])].find(
      (row) => row.id === payload.primaryBook
    );
    return findDuplicate(payload, book?.transactions ?? []);
  };

  /** Settles when the change is on screen; throws if it is not allowed. */
  const changeSimpleVoucher = (previous: SimpleVoucher, payload: UpdateSimpleVoucher) =>
    mutate((draft) => draft.updateSimpleVoucher(previous, payload), {
      books: Array.from(
        new Set([...bookIdsForVoucher(previous), payload.secondaryBook, payload.primaryBook].filter((id): id is string => !!id))
      ),
    });

  return {
    getVoucherState,
    findDuplicateEntry,
    /** Settles when the entry is on screen; throws if it is not allowed. `sent`: files already kept under its id. */
    createSimpleVoucher: (payload: NewSimpleVoucerPayload, sent?: { id: string; bills: Bill[] }) =>
      mutate(
        (draft) => {
          draft.createSimpleVoucher(payload, sent?.id, sent?.bills);
        },
        { books: bookIdsForSimplePayload(payload) }
      ),
    /** One payment in several books: all its entries in one save. `before` are those it has now. */
    saveSplit: (before: SimpleVoucher[], payment: SplitPayment, sent?: { id: string; bills: Bill[] }) =>
      mutate((draft) => writeSplit(draft, before, payment, sent), {
        books: Array.from(new Set([payment.book, ...payment.parts.map((part) => part.book), ...before.flatMap(bookIdsForVoucher)])),
      }),
    createSpecialVoucher: (payload: NewSpecialVoucerPayload) => {
      let created!: Voucher;
      mutate(
        (draft) => {
          created = draft.createSpecialVoucher(payload);
        },
        {
          books: [payload.primaryBook],
        }
      ).catch(reportSaveFailed);
      return created;
    },
    deleteVoucher: (data: Voucher) => {
      mutate((draft) => draft.deleteVoucher(data), {
        books: bookIdsForVoucher(data),
      }).catch(reportSaveFailed);
    },
    changeSimpleVoucher,
    updateSimpleVoucher: (previous: SimpleVoucher, payload: UpdateSimpleVoucher) => {
      changeSimpleVoucher(previous, payload).catch(reportSaveFailed);
    },
    updateSpecialVoucher: (
      previous: SpecialVoucher,
      payload: UpdateSpecialVoucher
    ) => {
      mutate(
        (draft) => draft.updateSpecialVoucher(previous, payload),
        { books: bookIdsForVoucher(previous) }
      ).catch(reportSaveFailed);
    },
    updateVoucherState: (id: string, updater: (current: Voucher) => Voucher) => {
      mutate((draft) => draft.updateVoucher(id, updater)).catch(reportSaveFailed);
    },
  };
};