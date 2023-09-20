import { useCreateRNGForm, useRNGForm } from "@/rng-form";

import { createSelectProps } from "@/rng-form/components";
import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { useFYWatch } from "../../state";
import { useVoucherAPI } from "../../voucher";
import { useAccountAPI } from "../_api";
import { NewAccountBookSchema, accountGroupOptions } from "../_schema";

export const useCreateAccountModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createAccount } = useAccountAPI();
  // const { createDepriciationLedger } = useLedgerAPI();
  const fy = useFYWatch();
  const { createSpecialVoucher } = useVoucherAPI();

  const formProps = useCreateRNGForm(NewAccountBookSchema, {
    name: "create-new-account-modal",
    modal: true,
    meta: { formTitle: "Create New Account" },

    initialValues: {
      group: undefined,

      name: undefined,
      description: undefined,

      accountNumber: undefined,
      ifscCode: undefined,

      openDate: fireDate(fy.fyStart),

      openBalance: undefined,
      openParticular: undefined,
    },
    onSubmit: (values) => {
      const book = createAccount(values);

      if (values.openBalance && values.openParticular) {
        const t = createSpecialVoucher({
          primaryBook: book.id,
          primaryBookType: book.recordType,
          transacionCategory: "open",
          type: values.openBalance > 0 ? "CR" : "DR",
          amount:
            values.openBalance > 0 ? values.openBalance : -values.openBalance,
          date: values.openDate,
          particular: values.openParticular,
        });

        console.log(t);
      }
    },
    uiSchema: [
      {
        name: "group",
        type: "select",
        label: "Account Type",
        autoFocus: true,
        ...createSelectProps(accountGroupOptions, {
          getOptionLabel: (option) => option,
          optionModifier: (option) => option,
          isOptionEqualToValue: (o, v) => o == v,
        }),
      },
      { name: "name", type: "text", label: "Name" },
      { name: "description", type: "text", label: "Description" },
      {
        name: "accountNumber",
        type: "text",
        label: "Account Number",
        renderLogic: async (val) =>
          Boolean(val.group !== "Other Account" && val.group !== "Fixed Asset"),
      },
      {
        name: "ifscCode",
        type: "text",
        label: "IFSC Code",
        renderLogic: async (val) =>
          Boolean(val.group !== "Other Account" && val.group !== "Fixed Asset"),
      },
      {
        name: "openDate",
        type: "date",
        label: "Book Opening Date",
        minDate: dayjs(fireDate(fy.fyStart)),
        maxDate: dayjs(fireDate(fy.fyEnd)),
        gridProps: { xs: 6 },
      },
      {
        name: "openBalance",
        type: "number",
        label: "Opening Balance",
        gridProps: { xs: 6 },
      },
      {
        name: "openParticular",
        type: "text",
        label: "Opening Balance Particular",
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
