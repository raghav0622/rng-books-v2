"use client";

import { useYearContext } from "../year/context";
import {
  bookIdsForSimplePayload,
  bookIdsForVoucher,
} from "../year/mutate-preload";
import { useVouchersWatch } from "../year/hooks";
import { findDuplicate } from "./duplicates";
import {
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

  return {
    getVoucherState,
    findDuplicateEntry,
    createSimpleVoucher: (payload: NewSimpleVoucerPayload) => {
      void mutate(
        (draft) => {
          draft.createSimpleVoucher(payload);
        },
        { books: bookIdsForSimplePayload(payload) }
      );
    },
    createSpecialVoucher: (payload: NewSpecialVoucerPayload) => {
      let created!: Voucher;
      void mutate(
        (draft) => {
          created = draft.createSpecialVoucher(payload);
        },
        {
          books: [payload.primaryBook],
        }
      );
      return created;
    },
    deleteVoucher: (data: Voucher) => {
      void mutate((draft) => draft.deleteVoucher(data), {
        books: bookIdsForVoucher(data),
      });
    },
    updateSimpleVoucher: (previous: SimpleVoucher, payload: UpdateSimpleVoucher) => {
      void mutate(
        async (draft) => {
          await draft.ensureVoucher(previous.id);
          draft.updateSimpleVoucher(previous, payload);
        },
        {
          books: Array.from(
            new Set(
              [
                ...bookIdsForVoucher(previous),
                payload.secondaryBook,
                payload.primaryBook,
              ].filter((id): id is string => !!id)
            )
          ),
        }
      );
    },
    updateSpecialVoucher: (
      previous: SpecialVoucher,
      payload: UpdateSpecialVoucher
    ) => {
      void mutate(
        async (draft) => {
          await draft.ensureVoucher(previous.id);
          draft.updateSpecialVoucher(previous, payload);
        },
        { books: bookIdsForVoucher(previous) }
      );
    },
    updateVoucherState: (id: string, updater: (current: Voucher) => Voucher) => {
      void mutate((draft) => draft.updateVoucher(id, updater), { vouchers: true });
    },
  };
};