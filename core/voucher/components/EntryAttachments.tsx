"use client";

import { AttachFile } from "@mui/icons-material";
import { Button, SxProps, Theme } from "@mui/material";
import { useState } from "react";
import { BillsDialog } from "../../windows";
import { SimpleVoucher } from "../_schema";

/** The attachments of an entry that is being edited; that window saves them itself. */
export function EntryAttachments({ entry, sx }: { entry: SimpleVoucher; sx?: SxProps<Theme> }) {
  const [open, setOpen] = useState(false);
  const count = entry.bills?.length ?? 0;
  return (
    <>
      <Button variant="outlined" size="small" startIcon={<AttachFile />} onClick={() => setOpen(true)} sx={sx}>
        {count ? `Attachments (${count})` : "Add attachment"}
      </Button>
      {open ? <BillsDialog entry={entry} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
