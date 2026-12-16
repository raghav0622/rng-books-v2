import type { Firestore } from "firebase/firestore";
import type { Company } from "@/core/company/_schema";
import {
  BALANCE_SHEET_GROUP_ID,
  CAPITAL_ACCOUNT_GROUP_ID,
  makeBuiltinGroups,
} from "@/core/group/_schema";
import { YearDraft } from "@/core/year/draft";
import type { YearData } from "@/core/year/types";

export const fakeDb = {} as Firestore;

export function emptyYearData(
  overrides?: Partial<YearData["header"]>
): YearData {
  const groups = makeBuiltinGroups();
  const company: Company = {
    id: "co1",
    name: "Test Co",
    panCard: "ABCDE1234F",
    userId: "u1",
    fy: [],
  };
  return {
    header: {
      id: "fy-test",
      companyId: company.id,
      userId: "u1",
      name: "2024-25",
      fyStart: new Date(2024, 3, 1),
      fyEnd: new Date(2025, 2, 31),
      capitalBackForward: 0,
      capitalCarryFoward: 0,
      accountsIds: [],
      ledgersIds: [],
      groupIds: groups.map((group) => group.id),
      transactionIds: [],
      storage: "split",
      ...overrides,
    },
    company,
    accounts: {},
    ledgers: {},
    groups: Object.fromEntries(groups.map((group) => [group.id, group])),
    vouchers: {},
    entries: {},
    entriesLoaded: {},
    vouchersLoaded: true,
  };
}

export function makeDraft(data?: YearData) {
  return new YearDraft(data ?? emptyYearData(), fakeDb);
}

export { BALANCE_SHEET_GROUP_ID, CAPITAL_ACCOUNT_GROUP_ID };