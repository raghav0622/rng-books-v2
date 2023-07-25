"use client";

import { logicalRender } from "@/schema-utils";
import { useFYState, useGroupAPI } from "../api";
import { ReportingTransactionTable } from "./ReportingTransactionTable";

const GroupReport: React.FC<{ id: string }> = ({ id }) => {
  const { getGroupData } = useGroupAPI();
  const group = getGroupData(id);

  return (
    <ReportingTransactionTable
      id={"report-bs-groups" + group.id}
      title={group.name}
      watch={group.watch}
      crForwardLabel="Net Cr"
      drForwardLabel="Net Dr"
      watchUpdater={(w) => ({
        ...w,
        balance: w.type === "Ledger" ? -w.balance : w.balance,
      })}
      crDescription="Assets"
      drDescription="Liabilites"
    />
  );
};

export const BalanceSheetGroups = () => {
  const { groups } = useFYState();
  const bsgroups = groups.filter(
    (g) => !!!g.group && !!!g.capital && g.primary
  );

  return logicalRender(
    !!bsgroups.length,
    <>
      {bsgroups.map((g) => (
        <GroupReport id={g.id} key={"capital-group" + g.id} />
      ))}
    </>
  );
};
