"use client";

import { useYearContext } from "../year/context";
import {
  bookIdsForSimplePayload,
  bookIdsForVoucher,
} from "../year/mutate-preload";
import { useVouchersWatch } from "../year/hooks";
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
  const { mutate, getVoucher } = useYearContext();

  const getVoucherState = (id: string): Voucher | undefined => getVoucher(id);

  return {
    getVoucherState,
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
        (draft) => draft.updateSimpleVoucher(previous, payload),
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
        (draft) => draft.updateSpecialVoucher(previous, payload),
        { books: bookIdsForVoucher(previous) }
      );
    },
    updateVoucherState: (id: string, updater: (current: Voucher) => Voucher) => {
      void mutate((draft) => draft.updateVoucher(id, updater), { vouchers: true });
    },
  };
};