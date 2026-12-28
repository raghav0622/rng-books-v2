"use client";

import { Button } from "@mui/material";
import { useState } from "react";
import { MassEditDialog } from "../../windows";
import type { MassEditProps } from "./MassEditDialog";

export function MassEditTransactions(props: MassEditProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="small" variant="contained" disabled={props.selected.length === 0} onClick={() => setOpen(true)}>
        Mass edit
      </Button>
      {open ? <MassEditDialog {...props} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
