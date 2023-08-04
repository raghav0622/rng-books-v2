import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler, UseModalForm } from "@/schema-utils";
import { useLedgerAPI } from "../_api";
import { LedgerBook, UpdateLedgerBookSchema } from "../_schema";

export const useUpdateAccountModal = (account: LedgerBook): UseModalForm => {
  const { updateAccountState } = useLedgerAPI();

  const formProps = useCreateRNGForm(
    UpdateLedgerBookSchema.pick({
      name: true,
      accountNumber: true,
      ifscCode: true,
      description: true,
    }),
    {
      name: "update-account-data-modal",
      modal: true,
      meta: { formTitle: `Account Data - ${account.name}` },
      initialValues: {
        ...account,
      },
      onSubmit: async (values) => {
        const data = await APIFormErrorHandler(async () => {
          updateAccountState(account.id, () => values);
          return {
            errors: false,
          };
        });

        return data;
      },
      uiSchema: [
        {
          name: "name",
          type: "text",
          label: "Name",
          autoFocus: true,
        },
        {
          name: "description",
          type: "text",
          label: "Description",
        },
        {
          name: "accountNumber",
          type:
            account.group === "Other Account" ||
            account.group === "Fixed Deposit"
              ? "hidden"
              : "text",
          label: "Account Number",
        },
        {
          name: "ifscCode",
          type:
            account.group === "Other Account" ||
            account.group === "Fixed Deposit"
              ? "hidden"
              : "text",
          label: "IFSC Code",
        },
      ],
      ui: { submitButtonProps: { fullWidth: true } },
    }
  );
  const { open, content } = useRNGForm(formProps);

  return {
    open: () => {
      if (open) open();
    },
    content,
  };
};
