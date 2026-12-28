import { ifscHint } from "@/core/utils/ifsc";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/options";
import { APIFormErrorHandler, UseModalForm } from "@/schema-utils";
import { useAccountGroupsList } from "../../group";
import { useAccountAPI } from "../_api";
import { AccountBook, UpdateAccountBookSchema } from "../_schema";
import { HALF } from "./CreateAccountModal";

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
    }),
    {
      name: "update-account-data-modal",
      modal: true,
      meta: { formTitle: `Edit ${account.name}` },
      initialValues: {
        ...account,
        accountNumber: account.accountNumber ?? "",
        ifscCode: account.ifscCode ?? "",
        description: account.description ?? "",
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
          label: "Account number (optional)",
          gridProps: HALF,
        },
        {
          name: "ifscCode",
          type: "text",
          label: "IFSC code (optional)",
          gridProps: HALF,
          description: ((value: unknown) => ifscHint(value)) as never,
          inputProps: { style: { textTransform: "uppercase" }, maxLength: 14, autoCapitalize: "characters" },
        },
      ],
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
