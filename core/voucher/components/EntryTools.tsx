"use client";

import { Box, ButtonBase, Typography } from "@/components/ui";
import { useFilePick } from "@/core/bills/AttachmentPicker";
import { MAX_BILLS } from "@/core/bills/shrinkImage";
import { tokens } from "@/core/theme/theme";
import { BillsDialog } from "@/core/windows";
import { AttachFile, CallSplit, DomainAddOutlined, PhotoCameraOutlined, TagOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { type ReactNode, useState } from "react";
import type { EntryForm } from "./useEntryForm";

type Tool = { icon: ReactNode; /** On a phone, under the icon. */ word: string; name: string; onClick: () => void };

/** What else an entry can have: more books, a reference, attachments, the same in another company. */
export function EntryTools({ form, stacked, onReference }: { form: EntryForm; /** Of one width, each word under its icon. */ stacked?: boolean; onReference?: () => void }) {
  const { editing, lines, twin, files, busy } = form;
  const pick = useFilePick(form.addFiles);
  const [open, setOpen] = useState(false);
  const saved = form.withBills?.bills?.length ?? 0;
  const room = !editing && files.length < MAX_BILLS;
  const tools: (Tool | false | null)[] = [
    !lines && !twin?.on && { icon: <CallSplit sx={{ transform: "rotate(90deg)" }} />, word: "Split", name: "Split", onClick: form.split },
    onReference ? { icon: <TagOutlined />, word: "Ref no.", name: "Cheque / UPI ref no.", onClick: onReference } : null,
    room && pick.photo ? { icon: <PhotoCameraOutlined />, word: "Photo", name: "Take photo", onClick: pick.photo } : null,
    room && { icon: <AttachFile />, word: "Attach", name: "Add attachment", onClick: pick.file },
    !!editing && { icon: <AttachFile />, word: saved ? `Attached ${saved}` : "Attach", name: saved ? `Attachments (${saved})` : "Add attachment", onClick: () => setOpen(true) },
    // On its way out it has a button of its own to stay.
    !!twin?.possible && !twin.on && !twin.leaving && { icon: <DomainAddOutlined />, word: "Company", name: "Also in another company", onClick: twin.open },
  ];
  const shown = tools.filter((tool): tool is Tool => !!tool);
  return (
    <>
      <Box sx={stacked ? { display: "grid", gridAutoFlow: "column", gridAutoColumns: "minmax(0, 1fr)", gap: "5px" } : { display: "flex", flexWrap: "wrap", gap: 1 }}>
        {shown.map(({ icon, word, name, onClick }) =>
          stacked ? (
            <ButtonBase
              key={word}
              aria-label={name}
              disabled={busy}
              onClick={onClick}
              sx={{ flexDirection: "column", gap: "1px", height: 46, borderRadius: "14px", bgcolor: tokens.soft, color: tokens.inkSoft, "& svg": { fontSize: 20 }, "&:active": { opacity: 1, bgcolor: tokens.softOver } }}
            >
              {icon}
              <Typography component="span" noWrap sx={{ maxWidth: "100%", fontSize: 12.5, fontWeight: 600, lineHeight: 1.15 }}>{word}</Typography>
            </ButtonBase>
          ) : (
            <Button key={word} variant="outlined" size="small" startIcon={icon} disabled={busy} onClick={onClick}>{name}</Button>
          )
        )}
      </Box>
      {pick.inputs}
      {open && editing ? <BillsDialog entry={form.withBills} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
