"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";

import { APIFormErrorHandler, fireDate } from "@/schema-utils";
import dayjs from "dayjs";

import { useFYState } from "@/core/state";
import { useBookAPI } from "../_api";
import { AccountSubCategoryOptions, NewAccountSchema } from "../_schema";

export const useCreateAccountModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createAccount, createAdditionalLedgers } = useBookAPI();
  const fy = useFYState();
  const isCashAccountExist = !!fy.books.filter((b) => b.subCategory === "Cash")
    .length;

  const formProps = useCreateRNGForm(NewAccountSchema, {
    name: "create-account-modal",
    modal: true,
    meta: { formTitle: "Create New Account" },

    initialValues: {
      name: undefined,
      type: "Account",
      subCategory: "Savings Account",
      openBalance: undefined,
      openDate: fireDate(fy.fyStart),
      openParticular: undefined,
      nickName: undefined,
      accountNumber: undefined,
      ifscCode: undefined,
      group: undefined,
      primary: false,
    },
    onSubmit: async (values) => {
      return await APIFormErrorHandler(async () => {
        const book = createAccount(values);

        // createAdditionalLedgers(book);

        return {
          errors: false,
        };
      });
    },
    uiSchema: [
      { name: "type", type: "hidden" },
      {
        name: "subCategory",
        type: "select",
        label: "Account Type",
        autoFocus: true,
        gridProps: { xs: 4 },
        ...createSelectProps(
          AccountSubCategoryOptions.filter((opt) => {
            if (opt === "Cash" && isCashAccountExist) return false;

            return true;
          }),
          {
            getOptionLabel: (option) => option,
            optionModifier: (option) => option,
            isOptionEqualToValue: (o, v) => o == v,
          }
        ),
      },
      { name: "name", type: "text", label: "Name", gridProps: { xs: 8 } },
      {
        name: "nickName",
        type: "hidden",
      },
      {
        name: "accountNumber",
        type: "text",
        label: "Account Number",
        gridProps: { xs: 12 },
        renderLogic: async (val) =>
          Boolean(
            val.subCategory !== "Fixed Asset" && val.subCategory !== "Cash"
          ),
      },
      {
        name: "ifscCode",
        type: "text",
        label: "IFSC Code",
        gridProps: { xs: 12 },
        renderLogic: async (val) =>
          Boolean(
            val.subCategory !== "Fixed Asset" && val.subCategory !== "Cash"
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

      {
        name: "primary",
        type: "hidden",
      },
      // {
      //   type: "switch",
      //   label: "Primary Account",
      //   labelOnFalse: "Secondary Account",
      // },
    ],
    ui: { submitButtonProps: { fullWidth: true } },
  });
  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open,
  };
};
