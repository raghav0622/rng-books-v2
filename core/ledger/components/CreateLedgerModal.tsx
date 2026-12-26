import { useCreateRNGForm, useRNGForm } from "@/rng-form";

import { createSelectProps } from "@/rng-form/components";
import { useNewGroupGroupOptions } from "../../group";
import { useLedgerAPI } from "../_api";
import { LedgerBook, NewLedgerBookSchema } from "../_schema";

/** `name` is filled in to start with; `onCreated` gets the new ledger. */
export const useCreateLedgerModal = ({
  name = "",
  onCreated,
}: { name?: string; onCreated?: (ledger: LedgerBook) => void } = {}): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createLedger } = useLedgerAPI();
  const options = useNewGroupGroupOptions();

  const formProps = useCreateRNGForm(NewLedgerBookSchema, {
    name: "create-new-ledger-modal",
    modal: true,
    meta: { formTitle: "New ledger" },

    initialValues: {
      group: "",

      name,
      description: "",
    },
    onSubmit: async (values) => {
      const ledger = await createLedger(values);
      onCreated?.(ledger);
    },
    uiSchema: [
      {
        name: "group",
        type: "select",
        label: "Group",
        autoFocus: true,
        ...createSelectProps(options, {
          getOptionLabel: (option) => option.name,
          optionModifier: (option) => option.id,
          isOptionEqualToValue: (o, v) => o.id === v.id,
        }),
      },
      { name: "name", type: "text", label: "Name", inputProps: { autoCapitalize: "words" } },
      {
        name: "description",
        type: "text",
        label: "Description (optional)",
      },
    ],
    ui: { submitText: "Create ledger" },
  });

  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open,
  };
};
