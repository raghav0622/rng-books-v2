import { UseModalForm } from "@/core/common";
import { useFYState } from "@/core/state";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler } from "@/schema-utils";
import { useBookAPI } from "../_api";
import { Book, UpdateBookSchema } from "../_schema";

export const useUpdateBookModal = (book: Book): UseModalForm => {
  const {
    name,
    nickName,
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
  const formProps = useCreateRNGForm(UpdateBookSchema, {
    name: "update-book-modal",
    modal: true,
    meta: { formTitle: "Update Book Data" },
    initialValues: {
      name: name,
      nickName: nickName,
      group: group,
      capital: capital,
      accountNumber: accountNumber,
      ifscCode: ifscCode,
      primary: primary,
    },
    onSubmit: async (values) => {
      const data = await APIFormErrorHandler(async () => {
        updateBook(book.id, values);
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
        name: "primary",
        type: "switch",
        label: "Primary Account",
        labelOnFalse: "Secondary Account",
      },
      {
        name: "nickName",
        type: name.startsWith("Depriciation")
          ? "hidden"
          : subCategory === "Cash" || subCategory === "Fixed Asset"
          ? "hidden"
          : "text",
        label: "Nick Name",
      },
      {
        name: "accountNumber",
        type:
          subCategory === "Cash"
            ? "hidden"
            : type !== "Account"
            ? "hidden"
            : "text",
        label: "Account Number",
      },
      {
        name: "ifscCode",
        type:
          subCategory === "Cash" || subCategory === "Fixed Asset"
            ? "hidden"
            : type !== "Account"
            ? "hidden"
            : "text",
        label: "IFSC Code",
      },
      {
        name: "capital",
        type: name.startsWith("Depriciation")
          ? "hidden"
          : type === "Account"
          ? "hidden"
          : "switch",
        label: "Book Group Falls Under Capital Account",
        labelOnFalse: "Book Group doesnot Falls Under Capital Account",
        renderLogic: async (formData) => !formData.group,
      },
      {
        name: "group",
        type: type === "Account" ? "hidden" : "select",
        label: "Book Group",
        ...createSelectProps(fy.groups, {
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
