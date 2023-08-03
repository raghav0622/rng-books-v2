import { sortBy } from "lodash";
import { FY } from "./fy";

export const useReportData = (fy: FY) => {
  const { capital, groups, books } = fy;

  const primaryCapitalGroups = groups.filter((g) => g.summarize && g.capital);

  const bsGroups = groups.filter(
    (g) => !g.capital && !g.group && g.type === "Account"
  );

  const bsGroupsWatchBs = groups.filter(
    (g) =>
      (!!!g.capital && !!!g.group && g.id !== "bank-accounts") ||
      g.group === "bank-accounts"
  );

  const bsbooks = books.filter(
    (g) => !g.capital && !g.group && g.type === "Account"
  );

  const balanceSheetWatch = [...bsGroups, ...bsbooks];

  const accountSatements = sortBy(
    books.filter((i) => i.type === "Account"),
    "transactionCount"
  );

  const ledgerStatements = sortBy(
    books.filter((i) => i.type === "Ledger"),
    "transactionCount"
  );

  const getBookData = (id: string) => {
    return books.filter((i) => i.id === id)[0];
  };
  return {
    primaryCapitalGroups,
    capital,
    balanceSheetWatch,
    bsGroups,
    bsbooks,
    bsGroupsWatchBs,
    accountSatements,
    ledgerStatements,
    getBookData,
    groups,
  };
};
