"use client";

import { Container, Stack } from "@mui/material";
import { ReportingTransactionTable } from "../report";
import { useFYState } from "../state";

export default function ReportPage() {
  const { capital } = useFYState();

  const creditTransactions = capital.watch.filter((w) => w.balance > 0);
  const debitTransactions = capital.watch.filter((w) => w.balance < 0);

  return (
    <Container maxWidth="md" sx={{ my: 2 }}>
      <Stack gap={2}>
        {/* <Stack direction={"row"} gap={2} flexWrap={"wrap"}>
          {capitalGroups.map((g) => {
            return <ViewCard_Group id={g.id} key={"capital" + g.id} />;
          })}
        </Stack>
        <Stack direction={"row"} gap={2} flexWrap={"wrap"}>
          <GroupedBooks title="Capital A/c Books" books={capitalBooks} />
        </Stack> */}
        {/* <CapitalSummary />
         */}
        <ReportingTransactionTable
          debitTransactions={debitTransactions}
          creditTransactions={creditTransactions}
        />
      </Stack>
    </Container>
  );
}
