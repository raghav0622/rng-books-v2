import { ifscHint } from "@/core/utils/ifsc";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";

import { createSelectProps, createToggleButtonsProps } from "@/rng-form/components";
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
      openSide: "CR",
      openParticular: "",
    },
    onSubmit: async ({ openSide, ...values }) => {
      const openDate = values.openDate || fireDate(fy.fyStart);
      const book = await createAccount({ ...values, openDate });

      if (values.openBalance) {
        // A minus amount flips the side picked.
        const side = openSide === "DR" ? -1 : 1;
        const signed = values.openBalance * side;
        createSpecialVoucher({
          primaryBook: book.id,
          primaryBookType: book.recordType,
          transacionCategory: "open",
          type: signed > 0 ? "CR" : "DR",
          amount: Math.abs(signed),
          date: openDate,
          particular: values.openParticular || "Opening balance",
        });
      }
    },
    uiSchema: [
      {
        name: "openBalance",
        type: "number",
        label: "Opening balance (optional)",
        autoFocus: true,
        description: (() => "CR adds to the book, DR takes away") as never,
        gridProps: { xs: 8, sm: 9 },
      },
      {
        name: "openSide",
        type: "toggle-button",
        ...createToggleButtonsProps(
          [
            { value: "CR", label: "CR" },
            { value: "DR", label: "DR" },
          ],
          { getOptionLabel: (option) => option.label, optionModifier: (option) => option.value }
        ),
        toggleButtonProps: { size: "small", sx: { height: 56 } },
        gridProps: { xs: 4, sm: 3 },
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
        gridProps: { xs: 12 },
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
