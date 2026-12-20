"use client";

import { CompareArrows } from "@mui/icons-material";
import { Button, Tooltip } from "@mui/material";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { AccountBook } from "../account/_schema";

const BankMatchDialog = dynamic(() => import("./BankMatch").then((m) => m.BankMatchDialog), {
  ssr: false,
});

export function BankMatchButton({ account }: { account: AccountBook }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tooltip title="Compare with the statement from your bank">
        <Button
          size="small"
          variant="text"
          startIcon={<CompareArrows />}
          onClick={() => setOpen(true)}
          sx={{ height: 34, px: 1, whiteSpace: "nowrap" }}
        >
          Match bank
        </Button>
      </Tooltip>
      {open ? <BankMatchDialog account={account} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
