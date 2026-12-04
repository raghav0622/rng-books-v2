import "@/core/recoil-react-compat";
import { APIError } from "@/rng-resource";
import { atom, atomFamily, selector, useRecoilValue, waitForAll } from "recoil";
import { v4 as uuidv4 } from "uuid";
import { FY } from "../fy";
import { useAtomFamilyStateAPI, useIdsStateAPI } from "../utils";
import { LedgerBook, NewLedgerBookPayload } from "./_schema";

export const LedgersIdAtom = atom<string[]>({
  key: "ledgers",
  default: [],
});

export const LedgerBookAtomFamily = atomFamily<LedgerBook, string>({
  key: "ledger",
  default: undefined,
});

export const LedgersWatchSelector = selector<
  Pick<FY, "ledgers" | "ledgersIds">
>({
  key: "fy-ledgers-data",
  get({ get }) {
    const ids = get(LedgersIdAtom);
    const ledgers = get(waitForAll(ids.map((id) => LedgerBookAtomFamily(id))));

    return {
      ledgersIds: ids,
      ledgers,
    };
  },
});

export const useLedgersList = () => {
  const data = useRecoilValue(LedgersWatchSelector);

  return data;
};

export const useValidateNewLedger = () => {
  const { ledgers } = useLedgersList();

  const isLedgerNameUnique = (name: string) => {
    return Boolean(ledgers.filter((val) => val.name === name).length === 0);
  };

  return (payload: NewLedgerBookPayload) => {
    if (!payload.group?.trim()) {
      throw new APIError("Pick a group for this ledger.");
    }

    if (!isLedgerNameUnique(payload.name)) {
      throw new APIError("Ledger Name already in use!");
    }

    const newLedger = {
      balance: 0,
      group: payload.group,
      id: uuidv4(),
      lastTransactionDate: undefined,
      locked: false,
      name: payload.name,
      recordType: "ledger-book",
      transactionCount: 0,
      transactions: [],
      description: payload.description || undefined,
    } as LedgerBook;

    return newLedger;
  };
};

export const useLedgerAPI = () => {
  const { addID, removeID, populateIds, depopulateIds } =
    useIdsStateAPI(LedgersIdAtom);

  const {
    getAtom,
    depopulateAtom: resetAtom,
    setAtom,
    populateAtom,
    updateAtom,
  } = useAtomFamilyStateAPI(LedgerBookAtomFamily);

  const validateNewLedger = useValidateNewLedger();

  const addLedgerState = (ledger: LedgerBook) => {
    addID(ledger.id);
    setAtom(ledger.id, ledger);
  };

  const createLedger = (payload: NewLedgerBookPayload): LedgerBook => {
    const ledger = validateNewLedger(payload);
    addLedgerState(ledger);

    return ledger;
  };

  const deleteLedger = (id: string) => {
    const data = getAtom(id);
    if (data !== undefined) {
      if (data.transactions.length > 0) {
        data.transactions.forEach((t) => {
          // deleteTransaction(t);
        });
      }
      resetAtom(id);
      removeID(id);
    }
  };

  return {
    createLedger,
    deleteLedger,
    getLedgerState: getAtom,
    depopulateLedgerState: resetAtom,
    setLedgerState: setAtom,
    populateLedgerState: populateAtom,
    updateLedgerState: updateAtom,
    populateLedgerIds: populateIds,
    depopulateLedgerIds: depopulateIds,
  };
};
