import { ifscHint } from "@/core/utils/ifsc";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler, UseModalForm } from "@/schema-utils";
import { useAccountGroupsList } from "../../group";
import { useAccountAPI } from "../_api";
import { AccountBook, UpdateAccountBookSchema } from "../_schema";

export const useUpdateAccountModal = (account: AccountBook): UseModalForm => {
  const { updateAccountState } = useAccountAPI();
  const groupOptions = useAccountGroupsList();

  const formProps = useCreateRNGForm(
    UpdateAccountBookSchema.pick({
      group: true,
      name: true,
      accountNumber: true,
      ifscCode: true,
      description: true,
      phone: true,
    }),
    {
      name: "update-account-data-modal",
      modal: true,
      meta: { formTitle: `Account Data - ${account.name}` },
      initialValues: {
        ...account,
        accountNumber: account.accountNumber ?? "",
        ifscCode: account.ifscCode ?? "",
        description: account.description ?? "",
        phone: account.phone ?? "",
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
          name: "group",
          type: "select",
          label: "Group",
          ...createSelectProps(groupOptions, {
            getOptionLabel: (option) => option.name,
            optionModifier: (option) => option.id,
            isOptionEqualToValue: (o, v) => o.id === v.id,
          }),
        },
        {
          name: "description",
          type: "text",
          label: "Description (optional)",
        },
        {
          name: "accountNumber",
          type: "text",
          label: "Account Number (optional)",
        },
        {
          name: "ifscCode",
          type: "text",
          label: "IFSC Code (optional)",
        description: ((value: unknown) => ifscHint(value)) as never,
        inputProps: { style: { textTransform: "uppercase" }, maxLength: 14 },
        },
        {
          name: "phone",
          type: "text",
          label: "Mobile for WhatsApp (optional)",
          inputProps: { inputMode: "tel", maxLength: 16 },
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
