"use client";

import { logicalRender } from "@/schema-utils";
import { useFYState, useGroupAPI } from "../api";
import { ReportingTransactionTable } from "./ReportingTransactionTable";

const GroupReport: React.FC<{ id: string }> = ({ id }) => {
  const { getGroupData } = useGroupAPI();
  const group = getGroupData(id);
  const { name } = useFYState();

  return (
    <ReportingTransactionTable
      id={"report-bs-groups" + group.id}
      title={`${group.name} for ${name}`}
      watch={group.watch}
      crForwardLabel="Net Cr"
      drForwardLabel="Net Dr"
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
