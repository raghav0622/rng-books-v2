"use client";

import { ToolbarRow, useInToolbarMenu } from "@/components/ToolbarMenu";
import { CompareArrows } from "@mui/icons-material";
import { Button } from "@mui/material";
import { Tip } from "@/components/ui";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { AccountBook } from "../account/_schema";

const BankMatchDialog = dynamic(() => import("./BankMatch").then((m) => m.BankMatchDialog), {
  ssr: false,
});

export function BankMatchButton({ account, label = "Match bank" }: { account: AccountBook; label?: string }) {
  const [open, setOpen] = useState(false);
  const inMenu = useInToolbarMenu();
  return (
    <>
      {inMenu ? (
        <ToolbarRow icon={<CompareArrows />} label="Match bank statement" onClick={() => setOpen(true)} />
      ) : (
        <Tip title="Compare with the statement from your bank">
          <Button
            size="small"
            variant="text"
            startIcon={<CompareArrows />}
            onClick={() => setOpen(true)}
            sx={{ height: 34, px: 1, whiteSpace: "nowrap" }}
          >
            {label}
          </Button>
        </Tip>
      )}
      {open ? <BankMatchDialog account={account} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
