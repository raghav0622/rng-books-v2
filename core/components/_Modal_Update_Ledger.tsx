import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler } from "@/schema-utils";
import {
  LedgerBook,
  UpdateLedgerSchema,
  UseModalForm,
  useGroupDataAPI,
  useLedgerAPI,
} from "../api";

export const useUpdateLedgerModal = (book: LedgerBook): UseModalForm => {
  const { name, group, capital, type, subCategory } = book;
  const { updateLedger } = useLedgerAPI();
  const { newLedgerGroup } = useGroupDataAPI();
  const formProps = useCreateRNGForm(UpdateLedgerSchema, {
    name: "update-ledger-modal",
    modal: true,
    meta: { formTitle: "Update Ledger Data" },
    initialValues: {
      name: name,
      group: group,
      capital: capital,
    },
    onSubmit: async (values) => {
      const data = await APIFormErrorHandler(async () => {
        updateLedger(book.id, values);
        return {
          errors: false,
        };
      });

      return data;
    },
    uiSchema: [
      {
        name: "name",
        type: name.startsWith("Depriciation") ? "hidden" : "text",
        label: "Name",
        autoFocus: true,
      },
      {
        name: "capital",
        type: "switch",
        label: "Book Falls Under Capital Account",
        labelOnFalse: "Book doesnot Falls Under Capital Account",
        renderLogic: async (formData) => !formData.group,
      },
      {
        name: "group",
        type: "select",
        label: "Book Group",
        ...createSelectProps(newLedgerGroup, {
          getOptionLabel: (option) => option.name,
          optionModifier: (option) => option.id,
          isOptionEqualToValue(option, value) {
            return option.id === value.id;
          },
        }),
        renderLogic: async (formData) => !formData.capital,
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
