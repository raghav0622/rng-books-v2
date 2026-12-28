import { ifscHint } from "@/core/utils/ifsc";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";

import { createSelectProps, createToggleButtonsProps } from "@/rng-form/options";
import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { useAccountGroupsList } from "../../group";
import { useFYWatch } from "../../state";
import { useVoucherAPI } from "../../voucher";
import { useAccountAPI } from "../_api";
import { AccountBook, NewAccountBookSchema } from "../_schema";

/** Two boxes to a line, but not on a phone. */
/** Two beside each other, as soon as both of their names can be read. */
export const HALF = { xs: 12, sm: 6, sx: { "@media (min-width: 460px)": { width: "50%" } } };

/** `name` is filled in to start with; `onCreated` gets the new account. */
export const useCreateAccountModal = ({
  name = "",
  onCreated,
}: { name?: string; onCreated?: (account: AccountBook) => void } = {}): {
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
    meta: { formTitle: "New account" },

    initialValues: {
      group: "",

      name,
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
      onCreated?.(book);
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
      { name: "name", type: "text", label: "Name", inputProps: { autoCapitalize: "words" } },
      {
        name: "openBalance",
        type: "number",
        label: "Opening balance (optional)",
        inputProps: { inputMode: "decimal" },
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
        toggleButtonProps: { size: "small", sx: { height: 48 } },
        gridProps: { xs: 4, sm: 3 },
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
      {
        name: "openDate",
        type: "date",
        label: "Opening date (optional)",
        minDate: dayjs(fireDate(fy.fyStart)),
        maxDate: dayjs(fireDate(fy.fyEnd)),
        gridProps: HALF,
      },
      {
        name: "openParticular",
        type: "text",
        label: "Opening particular (optional)",
        gridProps: HALF,
      },
    ],
    ui: { submitText: "Create account" },
  });

  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open,
  };
};
