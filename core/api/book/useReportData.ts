import { Company } from "../company";
import { FY } from "../fy";
import { Group } from "../group";
import { Book } from "../voucher";

export const useReportData = (fy: FY & { company: Company }) => {
  const { accounts, ledgers } = fy;

  // const primaryCapitalGroups = groups.filter((g) => g.summarize && g.capital);

  // const bsGroups = groups.filter(
  //   (g) => !g.capital && !g.group && g.type === "Account"
  // );

  // const bsGroupsWatchBs = groups.filter(
  //   (g) =>
  //     (!!!g.capital && !!!g.group && g.id !== "bank-accounts") ||
  //     g.group === "bank-accounts"
  // );

  // const bsbooks = books.filter(
  //   (g) => !g.capital && !g.group && g.type === "Account"
  // );

  // const balanceSheetWatch = [...bsGroups, ...bsbooks];

  // const accountSatements = sortBy(
  //   books.filter((i) => i.type === "Account"),
  //   "transactionCount"
  // );

  // const ledgerStatements = sortBy(
  //   books.filter((i) => i.type === "Ledger"),
  //   "transactionCount"
  // );

  const getBookData = (id: string) => {
    return [...fy.accounts, ...fy.ledgers].filter(
      (i) => i.id === id
    )[0] as Book;
  };
  const getGroupData = (id: string) => {
    return [...fy.groups].filter((i) => i.id === id)[0] as Group;
  };
  return {
    getBookData,
    getGroupData,
    company: fy.company,
  };
};
