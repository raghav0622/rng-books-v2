"use client";

import { AskToClose } from "@/core/theme/AskToClose";
import { Dialog } from "@/components/ui";
import { useMediaQuery } from "@mui/material";
import { type SyntheticEvent, useState } from "react";
import { PhoneEntryForm } from "./PhoneEntryForm";
import { type EntryFormProps, useEntryForm } from "./useEntryForm";
import { WideEntryForm } from "./WideEntryForm";

/** New entry, a copy of one, or (with `editing`) an entry to change. */
export function EntryDialog(props: EntryFormProps) {
  const form = useEntryForm(props);
  const phone = useMediaQuery("(max-width:599.95px)", { noSsr: true });
  const { onClose, editing, prefill } = props;
  const [leaving, setLeaving] = useState(false);
  const Form = phone ? PhoneEntryForm : WideEntryForm;
  return (
    <>
      <Dialog
        open
        onClose={(event, reason) => {
          if (form.busy) return;
          // A tap beside the form, a swipe down and a phone's Back button (an Escape nobody typed) come before one thinks: what was typed is not thrown away by them.
          if (form.changed && (reason === "backdropClick" || !(event as SyntheticEvent).isTrusted)) return setLeaving(true);
          onClose();
        }}
        fullWidth
        maxWidth="sm"
      >
        <Form
          form={form}
          head={{
            title: editing ? "Edit entry" : (prefill?.title ?? "New entry"),
            // From another app: no page behind it said whose books these are.
            note: prefill?.files ? `${form.fy.company?.name} · FY ${form.fy.name}` : undefined,
            onClose,
          }}
        />
      </Dialog>
      {leaving ? <AskToClose onClose={onClose} onStay={() => setLeaving(false)} /> : null}
    </>
  );
}
