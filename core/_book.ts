import { NewBook, useValidateNewBook } from "@/schema";
import { useFYState } from "@/state";

export const useCreateBook = () => {
  const validate = useValidateNewBook();
  const [, setFy] = useFYState();

  // const link = useLinkGroup();
  // const addTransRecord = useAddTransactionRecord();
  // const linkCapital = useLinkCapital();

  return async (payload: NewBook) => {
    // step 1 - validate book payload to create
    const newBook = await validate(payload);

    setFy((fy) => {
      return {
        ...fy,
        books: [...fy.books, newBook],
      };
    });

    // step 4 - first entry if any
    // if (payload.openBalance && payload.openParticular) {
    // const newTransaction = await addTransRecord({
    //   amount:
    //     payload.openBalance > 0 ? payload.openBalance : -payload.openBalance,
    //   date: payload.openDate,
    //   type: payload.openBalance > 0 ? "CR" : "DR",
    //   primaryParticular: payload.openParticular,
    //   remark: "",
    //   secondaryBook: "",
    //   secondaryParticular: "",
    //   companyFYId: createdBook.companyFYId,
    //   companyId: createdBook.companyId,
    //   primaryBook: createdBook.id,
    //   userId: createdBook.userId,
    // });
    // const firstEntry = {
    //   ...newTransaction,
    //   nextBalance: payload.openBalance,
    //   prevBalance: 0,
    //   order: 1,
    // } as BookEntry;
    // updateDoc(bookRef, {
    //   transactions: arrayUnion(firstEntry),
    //   transactionCount: 1,
    //   balance: payload.openBalance,
    // });
    // }

    // if (createdBook.group && createdBook.group !== "") {
    // await link(createdBook.group, {
    //   id: createdBook.id,
    //   name: createdBook.name,
    //   balance: payload.openBalance || 0,
    //   recordType: "book",
    //   nickName: createdBook.nickName || "",
    // });
    // }

    // if (createdBook.capital) {
    //   await linkCapital({
    //     id: createdBook.id,
    //     name: createdBook.name,
    //     balance: payload.openBalance || 0,
    //     recordType: "book",
    //     nickName: createdBook.nickName || "",
    //   });
    // }
  };
};
