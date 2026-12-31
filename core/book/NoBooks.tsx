"use client";

import { EmptyState } from "@/components";
import { Stack } from "@/components/ui";
import { useCreateAccountModal } from "@/core/account/components/CreateAccountModal";
import { useCreateLedgerModal } from "@/core/ledger/components/CreateLedgerModal";
import { useFYWatch } from "@/core/state";
import { AccountBalanceWalletOutlined, Add, MenuBookOutlined, PlaylistAddOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { useManyBooksDialog } from "./useManyBooksDialog";

const KINDS = {
  account: { icon: <AccountBalanceWalletOutlined />, title: "No accounts yet", what: "Cash, bank accounts, deposits, loans and what you own: one book for each.", add: "New account" },
  ledger: { icon: <MenuBookOutlined />, title: "No ledgers yet", what: "Income, expenses and drawings: one book for each.", add: "New ledger" },
};

/** The list of accounts or ledgers while there is none: what belongs here, and the button to begin with. */
export function NoBooks({ kind }: { kind: "account" | "ledger" }) {
  const { icon, title, what, add } = KINDS[kind];
  const fy = useFYWatch();
  const account = useCreateAccountModal();
  const ledger = useCreateLedgerModal();
  const many = useManyBooksDialog();
  return (
    <>
      <EmptyState
        icon={icon}
        title={title}
        action={
          fy.locked ? null : (
            <Stack direction="row" flexWrap="wrap" justifyContent="center" gap={0.75}>
              <Button variant="contained" startIcon={<Add />} onClick={() => (kind === "account" ? account : ledger).open()}>
                {add}
              </Button>
              <Button variant="contained" color="secondary" startIcon={<PlaylistAddOutlined />} onClick={() => (kind === "account" ? many.openAccounts : many.open)()} sx={{ bgcolor: "#fff" }}>
                {kind === "account" ? "Many accounts" : "Many ledgers"}
              </Button>
            </Stack>
          )
        }
      >
        {what}
      </EmptyState>
      {account.content}
      {ledger.content}
      {many.content}
    </>
  );
}
