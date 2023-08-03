"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";

import { createSelectProps } from "@/rng-form/components";
import { fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import {
  NewAccountSchema,
  useAccountAPI,
  useAccountData,
  useFYState,
  useLedgerAPI,
} from "../api";

export const useCreateAccountModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createAccount } = useAccountAPI();
  const { createDepriciationLedger } = useLedgerAPI();
  const fy = useFYState();
  const { newAccountSubcategoryOptions } = useAccountData();

  const formProps = useCreateRNGForm(NewAccountSchema, {
    name: "create-account-modal",
    modal: true,
    meta: { formTitle: "Create New Account" },

    initialValues: {
      subCategory: "Savings Account",

      name: undefined,

      accountNumber: undefined,
      ifscCode: undefined,

      openDate: fireDate(fy.fyStart),

      openBalance: undefined,
      openParticular: undefined,
    },
    onSubmit: (values) => {
      const book = createAccount(values);

      if (book.subCategory === "Fixed Asset") {
        createDepriciationLedger(book);
      }
    },
    uiSchema: [
      {
        name: "subCategory",
        type: "select",
        label: "Account Type",
        autoFocus: true,
        gridProps: { xs: 12 },
        ...createSelectProps(newAccountSubcategoryOptions, {
          getOptionLabel: (option) => option,
          optionModifier: (option) => option,
          isOptionEqualToValue: (o, v) => o == v,
        }),
      },
      { name: "name", type: "text", label: "Name", gridProps: { xs: 12 } },
      {
        name: "accountNumber",
        type: "text",
        label: "Account Number",
        gridProps: { xs: 12 },
        renderLogic: async (val) =>
          Boolean(
            val.subCategory !== "Fixed Asset" &&
              val.subCategory !== "Cash" &&
              val.subCategory !== "Other Accounts"
          ),
      },
      {
        name: "ifscCode",
        type: "text",
        label: "IFSC Code",
        gridProps: { xs: 12 },
        renderLogic: async (val) =>
          Boolean(
            val.subCategory !== "Fixed Asset" &&
              val.subCategory !== "Cash" &&
              val.subCategory !== "Other Accounts"
          ),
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
