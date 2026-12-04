import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler, UseModalForm } from "@/schema-utils";
import { useNewGroupGroupOptions } from "../../group";
import { useLedgerAPI } from "../_api";
import { LedgerBook, UpdateLedgerBookSchema } from "../_schema";

export const useUpdateLedgerModal = (ledger: LedgerBook): UseModalForm => {
  const { updateLedgerState } = useLedgerAPI();
  const options = useNewGroupGroupOptions();

  const formProps = useCreateRNGForm(UpdateLedgerBookSchema, {
    name: "update-ledger-data-modal",
    modal: true,
    meta: { formTitle: `Ledger Data - ${ledger.name}` },
    initialValues: {
      ...ledger,
    },
    onSubmit: async (values) => {
      const data = await APIFormErrorHandler(async () => {
        updateLedgerState(ledger.id, () => values);
        return {
          errors: false,
        };
      });

      return data;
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
      { name: "name", type: "text", label: "Name" },
      {
        name: "description",
        type: "text",
        label: "Description (optional)",
      },
    ],
    ui: { submitButtonProps: { fullWidth: true } },
  });
  const { open, content } = useRNGForm(formProps);

  return {
    open: () => {
      if (open) open();
    },
    content,
  };
};
