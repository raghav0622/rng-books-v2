"use client";

import { Dialog } from "@/components/ui";
import { useMediaQuery } from "@mui/material";
import { ManyEntriesPhone } from "./ManyEntriesPhone";
import { ManyEntriesTable } from "./ManyEntriesTable";
import { type ManyProps, useManyEntries } from "./useManyEntries";

/** Many entries in one go: of one book, or each line with its own. All of them are saved together. */
export function ManyEntriesDialog(props: ManyProps) {
  const phone = useMediaQuery("(max-width:599.95px)", { noSsr: true });
  const form = useManyEntries(props, phone ? 1 : 10);
  const View = phone ? ManyEntriesPhone : ManyEntriesTable;
  return (
    <Dialog open onClose={() => !form.busy && form.close()} fullWidth maxWidth="lg">
      <View form={form} title={form.fixed ? `Many entries in ${form.fixed.name}` : "Many entries"} />
    </Dialog>
  );
}
