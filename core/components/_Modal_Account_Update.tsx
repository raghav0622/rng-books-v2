import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler } from "@/schema-utils";
import {
  AccountBook,
  UpdateAccountDataSchema,
  UseModalForm,
  useAccountAPI,
} from "../api";

export const useUpdateAccountModal = (account: AccountBook): UseModalForm => {
  const { name, accountNumber, ifscCode, subCategory } = account;
  const { updateAccount } = useAccountAPI();

  const formProps = useCreateRNGForm(UpdateAccountDataSchema, {
    name: "update-account-data-modal",
    modal: true,
    meta: { formTitle: "Update Account Data" },
    initialValues: {
      name: name,
      accountNumber: accountNumber,
      ifscCode: ifscCode,
    },
    onSubmit: async (values) => {
      const data = await APIFormErrorHandler(async () => {
        updateAccount(account.id, values);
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
        name: "accountNumber",
        type:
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
          subCategory === "Cash" ||
          subCategory === "Fixed Asset" ||
          subCategory === "Other Accounts"
            ? "hidden"
            : "text",
        label: "IFSC Code",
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
