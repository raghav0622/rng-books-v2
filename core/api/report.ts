import { sortBy } from "lodash";
import { createWatch } from "./common";
import { FY } from "./fy";

export const useReportData = (fy: FY) => {
  const { capital, groups, books } = fy;

  const primaryCapitalGroups = groups.filter((g) => g.primary && g.capital);

  const bsGroups = groups.filter((g) => !g.capital && !g.group);

  const bsGroupsWatchBs = groups.filter(
    (g) => !g.capital && (!g.group || g.group === "bank-accounts") && g.primary
  );

  const bsbooks = books.filter((g) => !g.capital && !g.group);

  const balanceSheetWatch = [...bsGroups, ...bsbooks].map((i) =>
    createWatch(i)
  );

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
  };
};
