import "@/core/recoil-react-compat";
import { cleanEmpty } from "@/schema-utils";
import { atom, atomFamily, selector, useRecoilValue, waitForAll } from "recoil";
import { v4 as uuidv4 } from "uuid";
import { useAccountAPI } from "../account";
import { FY } from "../fy";
import { useLedgerAPI } from "../ledger";
import { useAtomFamilyStateAPI, useIdsStateAPI } from "../utils";
import { Book, useBookEntryAPI } from "./_book-api";
import { isCapitalVoucher } from "./capital";
import {
  BookEntry,
  NewSimpleVoucerPayload,
  NewSpecialVoucerPayload,
  SimpleVoucher,
  SpecialVoucher,
  UpdateSimpleVoucher,
  UpdateSpecialVoucher,
  Voucher,
} from "./_schema";

export const VouchersIdAtom = atom<string[]>({
  key: "vouchers",
  default: [],
});

export const VoucherAtomFamily = atomFamily<Voucher, string>({
  key: "voucher",
  default: undefined,
});

export const VoucherWatchSelector = selector<
  Pick<FY, "transactionIds" | "transactions">
>({
  key: "fy-voucher-data",
  get({ get }) {
    const ids = get(VouchersIdAtom);
    const vouchers = get(waitForAll(ids.map((id) => VoucherAtomFamily(id))));

    return {
      transactionIds: ids,
      transactions: vouchers,
    };
  },
});

export const useVouchersList = () => {
  const data = useRecoilValue(VoucherWatchSelector);

  return data;
};

export const useValidateNewSimpleVoucher = () => {
  return ({
    primaryBook,
    secondaryBook,
    amount,
    date,
    type,
    particular,
    primaryBookType,
    secondaryBookType,
  }: NewSimpleVoucerPayload): SimpleVoucher => {
    const payload = cleanEmpty({
      amount: amount,
      date: date,
      primaryBook: primaryBook,
      primaryBookType: primaryBookType,
      type: type,
      particular: particular,
      secondaryBook: secondaryBook,
      secondaryBookType: secondaryBookType,
      id: uuidv4(),
      transacionCategory: "simple",
    }) as SimpleVoucher;

    if (
      primaryBookType === "ledger-book" &&
      secondaryBookType === "account-book"
    ) {
      return {
        ...payload,
        primaryBook: secondaryBook,
        secondaryBook: primaryBook,
        primaryBookType: secondaryBookType,
        secondaryBookType: primaryBookType,
      };
    }

    return payload;
  };
};

export const useVoucherAPI = () => {
  const { addID, removeID, populateIds, depopulateIds } =
    useIdsStateAPI(VouchersIdAtom);

  const {
    getAtom,
    depopulateAtom: resetAtom,
    setAtom,
    populateAtom,
    updateAtom,
  } = useAtomFamilyStateAPI(VoucherAtomFamily);
  const {
    addEntryInBook,
    removeEntryInBook,
    updateSimpleVoucherInBook,
    updateSpecialVoucherInBook,
  } = useBookEntryAPI();
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();
  const validateNewVoucher = useValidateNewSimpleVoucher();

  const createSecondaryBookEntry = (
    entry: SimpleVoucher,
    primaryBook: Book,
    secondaryBook: Book
  ): SimpleVoucher => {
    const primaryType = primaryBook.recordType;
    const secondaryType = secondaryBook && secondaryBook.recordType;

    if (
      (primaryType === "account-book" && secondaryType === "account-book") ||
      (primaryType === "ledger-book" && secondaryType === "ledger-book")
    ) {
      return {
        ...entry,
        primaryBook: secondaryBook.id,
        secondaryBook: primaryBook.id,
        type: entry.type === "CR" ? "DR" : "CR",
      } as SimpleVoucher;
    } else {
      return entry;
    }
  };

  const addVoucherState = (account: Voucher) => {
    addID(account.id);
    setAtom(account.id, account);
  };

  const createSimpleVoucher = (payload: NewSimpleVoucerPayload) => {
    const voucher = validateNewVoucher(payload);
    const primarybook =
      voucher.primaryBookType === "account-book"
        ? getAccountState(voucher.primaryBook)
        : getLedgerState(voucher.primaryBook);
    const secondarybook =
      voucher.secondaryBookType === "account-book"
        ? getAccountState(voucher.secondaryBook)
        : getLedgerState(voucher.secondaryBook);
    addVoucherState(voucher);
    addEntryInBook(primarybook, voucher);
    addEntryInBook(
      secondarybook,
      createSecondaryBookEntry(voucher, primarybook, secondarybook)
    );
    return voucher;
  };

  const createSpecialVoucher = (payload: NewSpecialVoucerPayload): Voucher => {
    const voucher = cleanEmpty({ id: uuidv4(), ...payload }) as Voucher;
    addVoucherState(voucher);

    if (!isCapitalVoucher(voucher)) {
      const primarybook =
        payload.primaryBookType === "account-book"
          ? getAccountState(payload.primaryBook)
          : getLedgerState(payload.primaryBook);
      addEntryInBook(primarybook, voucher);
    }

    return voucher;
  };

  const deleteVoucher = (data: Voucher | BookEntry) => {
    if (!isCapitalVoucher(data)) {
      if (
        data.primaryBookType === "account-book" ||
        data.primaryBookType === "ledger-book"
      ) {
        removeEntryInBook(data.primaryBook, data.primaryBookType, data.id);
      }

      if (
        !!data.secondaryBook &&
        (data.secondaryBookType === "account-book" ||
          data.secondaryBookType === "ledger-book")
      ) {
        removeEntryInBook(data.secondaryBook, data.secondaryBookType, data.id);
      }
    }

    resetAtom(data.id);
    removeID(data.id);
  };

  const updateSimpleVoucher = (
    previous: SimpleVoucher,
    payload: UpdateSimpleVoucher
  ) => {
    const primarybook =
      previous.primaryBookType === "account-book"
        ? getAccountState(previous.primaryBook)
        : getLedgerState(previous.primaryBook);

    const secondarybook =
      payload.secondaryBookType === "account-book"
        ? getAccountState(payload.secondaryBook)
        : getLedgerState(payload.secondaryBook);

    const updatedVoucher = {
      ...previous,
      amount: payload.amount,
      particular: payload.particular,
      type: payload.type,
      date: payload.date,
      secondaryBook: payload.secondaryBook,
      secondaryBookType: payload.secondaryBookType,
    } as SimpleVoucher;

    updateAtom(updatedVoucher.id, () => updatedVoucher);
    updateSimpleVoucherInBook(
      previous.primaryBook,
      previous.primaryBookType,
      updatedVoucher
    );

    if (previous.secondaryBook !== payload.secondaryBook) {
      removeEntryInBook(
        previous.secondaryBook,
        previous.secondaryBookType,
        previous.id
      );

      addEntryInBook(
        secondarybook,
        createSecondaryBookEntry(updatedVoucher, primarybook, secondarybook)
      );
    } else {
      updateSimpleVoucherInBook(
        payload.secondaryBook,
        previous.secondaryBookType,
        createSecondaryBookEntry(updatedVoucher, primarybook, secondarybook)
      );
    }
  };

  const updateSpecialVoucher = (
    previous: SpecialVoucher,
    payload: UpdateSpecialVoucher
  ) => {
    const updatedVoucher = {
      ...previous,
      amount: payload.amount,
      particular: payload.particular,
      type: payload.type,
      date: payload.date,
    } as SpecialVoucher;

    updateAtom(updatedVoucher.id, () => updatedVoucher);

    if (isCapitalVoucher(previous)) {
      return;
    }

    if (
      previous.primaryBookType === "account-book" ||
      previous.primaryBookType === "ledger-book"
    ) {
      updateSpecialVoucherInBook(
        previous.primaryBook,
        previous.primaryBookType,
        updatedVoucher
      );
    }
  };

  return {
    createSpecialVoucher,
    createSimpleVoucher,
    deleteVoucher,
    updateSimpleVoucher,
    getVoucherState: getAtom,
    depopulateVoucherState: resetAtom,
    setVoucherState: setAtom,
    populateVoucherState: populateAtom,
    updateVoucherState: updateAtom,
    populateVoucherIds: populateIds,
    depopulateVoucherIds: depopulateIds,
    updateSpecialVoucher,
  };
};
