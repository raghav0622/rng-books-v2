import { useCreateRNGForm, useRNGForm } from "@/rng-form";

import { createSelectProps } from "@/rng-form/components";
import { useNewGroupGroupOptions } from "../../group";
import { useLedgerAPI } from "../_api";
import { NewLedgerBookSchema } from "../_schema";

export const useCreateLedgerModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createLedger } = useLedgerAPI();
  const options = useNewGroupGroupOptions();

  const formProps = useCreateRNGForm(NewLedgerBookSchema, {
    name: "create-new-ledger-modal",
    modal: true,
    meta: { formTitle: "Create New Ledger" },

    initialValues: {
      group: undefined,

      name: undefined,
      description: undefined,
    },
    onSubmit: (values) => {
      const book = createLedger(values);

      // if (book.group === "Fixed Asset") {
      //   createDepriciationLedger(book);
      // }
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
          isOptionEqualToValue: (o, v) => o == v,
        }),
      },
      { name: "name", type: "text", label: "Name" },
      { name: "description", type: "text", label: "Description" },
    ],
    ui: { submitButtonProps: { fullWidth: true } },
  });

  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open,
  };
};
