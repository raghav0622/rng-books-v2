import { UseModalForm } from "@/core/api/common";
import { useFYState } from "@/core/api/state";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler } from "@/schema-utils";
import { useBookAPI, useBookDataAPI } from "../_api";
import { Book, UpdateBookSchema } from "../_schema";

export const useUpdateBookModal = (book: Book): UseModalForm => {
  const {
    name,
    group,
    capital,
    type,
    accountNumber,
    ifscCode,
    subCategory,
    primary,
  } = book;
  const fy = useFYState();
  const { updateBook } = useBookAPI();
  const { newLedgerGroup } = useBookDataAPI();
  const formProps = useCreateRNGForm(UpdateBookSchema, {
    name: "update-book-modal",
    modal: true,
    meta: { formTitle: "Update Book Data" },
    initialValues: {
      name: name,
      group: group,
      capital: capital,
      accountNumber: accountNumber,
      ifscCode: ifscCode,
      primary: primary,
    },
    onSubmit: async (values) => {
      const data = await APIFormErrorHandler(async () => {
        console.log("submit value", values);
        updateBook(book.id, values);
        return {
          errors: false,
        };
      });

      return data;
    },
    uiSchema: [
      { type: "hidden", name: "primary" },
      {
        name: "name",
        type: name.startsWith("Depriciation") ? "hidden" : "text",
        label: "Name",
        autoFocus: true,
      },
      {
        name: "accountNumber",
        type:
          type === "Ledger" ||
          subCategory === "Cash" ||
          subCategory === "Fixed Asset" ||
          subCategory === "Other Accounts"
            ? "hidden"
            : "text",
        label: "Account Number",
      },
      {
        name: "ifscCode",
        type:
          type === "Ledger" ||
          subCategory === "Cash" ||
          subCategory === "Fixed Asset" ||
          subCategory === "Other Accounts"
            ? "hidden"
            : "text",
        label: "IFSC Code",
      },
      {
        name: "capital",
        type: type === "Account" ? "hidden" : "switch",
        label: "Book Falls Under Capital Account",
        labelOnFalse: "Book doesnot Falls Under Capital Account",
        renderLogic: async (formData) => !formData.group,
      },
      {
        name: "group",
        type: type === "Account" ? "hidden" : "select",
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
