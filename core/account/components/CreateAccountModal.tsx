import { ifscHint } from "@/core/utils/ifsc";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";

import { createSelectProps } from "@/rng-form/components";
import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { useAccountGroupsList } from "../../group";
import { useFYWatch } from "../../state";
import { useVoucherAPI } from "../../voucher";
import { useAccountAPI } from "../_api";
import { NewAccountBookSchema } from "../_schema";

export const useCreateAccountModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createAccount } = useAccountAPI();
  const fy = useFYWatch();
  const { createSpecialVoucher } = useVoucherAPI();
  const groupOptions = useAccountGroupsList();

  const formProps = useCreateRNGForm(NewAccountBookSchema, {
    name: "create-new-account-modal",
    modal: true,
    meta: { formTitle: "Create New Account" },

    initialValues: {
      group: "",

      name: "",
      description: "",

      accountNumber: "",
      ifscCode: "",

      openDate: fireDate(fy.fyStart),

      openBalance: undefined,
      openParticular: "",
    },
    onSubmit: async (values) => {
      const openDate = values.openDate || fireDate(fy.fyStart);
      const book = await createAccount({ ...values, openDate });

      if (values.openBalance) {
        createSpecialVoucher({
          primaryBook: book.id,
          primaryBookType: book.recordType,
          transacionCategory: "open",
          type: values.openBalance > 0 ? "CR" : "DR",
          amount:
            values.openBalance > 0 ? values.openBalance : -values.openBalance,
          date: openDate,
          particular: values.openParticular || "Opening balance",
        });
      }
    },
    uiSchema: [
      {
        name: "group",
        type: "select",
        label: "Group",
        autoFocus: true,
        ...createSelectProps(groupOptions, {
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
        name: "openDate",
        type: "date",
        label: "Opening Date (optional)",
        minDate: dayjs(fireDate(fy.fyStart)),
        maxDate: dayjs(fireDate(fy.fyEnd)),
        gridProps: { xs: 12, sm: 6 },
      },
      {
        name: "openBalance",
        type: "number",
        label: "Opening Balance (optional)",
        gridProps: { xs: 12, sm: 6 },
      },
      {
        name: "openParticular",
        type: "text",
        label: "Opening Particular (optional)",
      },
    ],
    ui: { submitButtonProps: { fullWidth: true } },
  });

  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open,
  };
};
