import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import { Group } from "../group/_schema";
import { Book } from "../voucher/_schema";

export const useReportData = (fy: FY & { company: Company }) => {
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
