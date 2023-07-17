import { Transaction, doc, getDoc } from "firebase/firestore";
import { useFirestore } from "reactfire";
import {
  atom,
  selector,
  useRecoilState,
  useRecoilValue,
  useResetRecoilState,
} from "recoil";
import {
  Book,
  bookAtomFamily,
  bookIdAtom,
  useBookIdState,
  useBookState,
} from "../book";
import { Company } from "../company";
import { FY } from "../fy";
import {
  transactionAtomFamily,
  transactionIdsAtom,
  useTransactionIdState,
  useTransactionState,
} from "../transaction";

export const FYAtom = atom<FY>({
  key: "fy-state",
  default: undefined,
});

export const useInitialFYState = () => {
  const [initialFy, setInitialFy] = useRecoilState(FYAtom);
  const resetInitialFy = useResetRecoilState(FYAtom);

  return { initialFy, setInitialFy, resetInitialFy };
};

export const CompanyAtom = atom<Company>({
  key: "company-state",
  default: undefined,
});

export const useCompanyState = () => {
  const [company, setCompany] = useRecoilState(CompanyAtom);
  const resetCompany = useResetRecoilState(CompanyAtom);

  return { company, setCompany, resetCompany };
};

export const SyncedAtom = atom<boolean>({
  key: "sync-pending",
  default: false,
});

export const useSyncedState = () => {
  const [synced, setSynced] = useRecoilState(SyncedAtom);
  const resetSynced = useResetRecoilState(SyncedAtom);

  return { synced, setSynced, resetSynced };
};

export const useExecuteOperation = () => {
  const { synced, setSynced } = useSyncedState();

  return () => {
    setSynced(false);
  };
};

export const fySelector = selector<FY>({
  key: "fy-selector",

  //@ts-expect-error
  get({ get }) {
    const base = get(FYAtom);

    const bookIds = get(bookIdAtom);
    const books = bookIds
      .map((id) => get(bookAtomFamily(id)))
      .filter((el) => el !== undefined) as Book[];

    const transactionIds = get(transactionIdsAtom);
    const transactions = transactionIds
      .map((id) => get(transactionAtomFamily(id)))
      .filter((el) => el !== undefined) as Transaction[];

    return {
      ...base,
      bookIds,
      books,
      transactionIds,
      transactions,
    };
  },
});

export const useFYState = () => useRecoilValue(fySelector);

export const usePopulateAndDepopulateState = () => {
  const { initialFy, resetInitialFy, setInitialFy } = useInitialFYState();
  const { company, setCompany, resetCompany } = useCompanyState();
  const { synced, setSynced, resetSynced } = useSyncedState();
  const { populateBook: populateBookState, resetBook: resetBook } =
    useBookState();
  const { populate: populateTransactionsState, reset: resetTransaction } =
    useTransactionState();
  const { populateBookId: populateBookID, resetBookId: resetBookID } =
    useBookIdState();
  const { populate: populateTransactionID, reset: resetTransID } =
    useTransactionIdState();
  const firestore = useFirestore();
  const fy = useFYState();

  const populate = async (id: string) => {
    const docref = doc(firestore, "fy/" + id);
    const fyDB = await getDoc(docref);

    if (fyDB.exists()) {
      const fy = fyDB.data() as FY;
      const companyref = doc(firestore, "company/" + fy.companyId);
      const comapnyDB = (await getDoc(companyref)).data() as Company;

      setInitialFy(fy);
      setCompany(comapnyDB);

      populateBookID(fy.bookIds);

      fy.books.length > 0 &&
        fy.books.forEach((book) => populateBookState(book));

      populateTransactionID(fy.transactionIds);

      fy.transactions.length > 0 &&
        fy.transactions.forEach((transaction) =>
          populateTransactionsState(transaction)
        );

      setSynced(true);
    }
  };

  const dePopulate = () => {
    if (fy) {
      if (fy.books.length > 0) {
        fy.books.forEach((b) => resetBook(b.id));
      }
      if (fy.transactions.length > 0) {
        fy.transactions.forEach((b) => resetTransaction(b.id));
      }
      resetBookID();
      resetTransID();
      resetInitialFy();
      resetCompany();
      resetSynced();
    }
  };

  const render = initialFy !== undefined && company !== undefined;

  return { populate, render, dePopulate };
};
