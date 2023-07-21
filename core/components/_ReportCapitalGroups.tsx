"use client";

import { useGroupAPI } from "@/core/api/group";
import { useFYState } from "@/core/api/state";
import { ReportingTransactionTable } from "@/core/report";
import { logicalRender } from "@/schema-utils";

const GroupReport: React.FC<{ id: string }> = ({ id }) => {
  const { getGroupData } = useGroupAPI();
  const group = getGroupData(id);
  const { name } = useFYState();

  return (
    <ReportingTransactionTable
      id={"report-capital-group" + group.id}
      title={`${group.name} for ${name}`}
      watch={group.watch}
      crForwardLabel="Net Cr"
      drForwardLabel="Net Dr"
    />
  );
};

export const CapitalGroupsReport = () => {
  const { groups } = useFYState();
  const capitalGroups = groups.filter((g) => g.capital && g.primary);

  return logicalRender(
    !!capitalGroups.length,
    <>
      {capitalGroups.map((g) => (
        <GroupReport id={g.id} key={"capital-group" + g.id} />
      ))}
    </>
  );
};
