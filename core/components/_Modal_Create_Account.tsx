"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";

import { APIFormErrorHandler, boolean, fireDate } from "@/schema-utils";
import dayjs from "dayjs";

import { useFYState } from "@/core/api/state";
import { useBookAPI, useBookDataAPI } from "../_api";
import { NewAccountSchema } from "../_schema";

export const useCreateAccountModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const {
    createAccount,
    createDepriciationLedger,
    createInterestLedger,
    createTdsLedger,
  } = useBookAPI();
  const fy = useFYState();
  const { newAccountOptions } = useBookDataAPI();

  const formProps = useCreateRNGForm(
    NewAccountSchema.extend({
      intLedger: boolean.optional(),
      tdsLedger: boolean.optional(),
    }),
    {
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
        accountNumber: undefined,
        ifscCode: undefined,
        group: undefined,
        primary: false,
        intLedger: true,
        tdsLedger: true,
      },
      onSubmit: async ({ intLedger, tdsLedger, ...values }) => {
        return await APIFormErrorHandler(async () => {
          const book = createAccount(values);

          if (intLedger) {
            createInterestLedger(book);
          }
          if (tdsLedger) {
            createTdsLedger(book);
          }
          if (book.subCategory === "Fixed Asset") {
            createDepriciationLedger(book);
          }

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
          ...createSelectProps(newAccountOptions, {
            getOptionLabel: (option) => option,
            optionModifier: (option) => option,
            isOptionEqualToValue: (o, v) => o == v,
          }),
        },
        { name: "name", type: "text", label: "Name", gridProps: { xs: 8 } },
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

        {
          name: "primary",
          type: "hidden",
        },

        {
          name: "intLedger",
          type: "switch",
          label: "Create Interest ledger",
          labelOnFalse: "Donot Create Interest ledger",
          renderLogic: async (data) =>
            data.subCategory !== "Cash" && data.subCategory !== "Fixed Asset",
        },
        {
          name: "tdsLedger",
          type: "switch",
          label: "Create TDS ledger",
          labelOnFalse: "Donot Create TDS ledger",

          renderLogic: async (data) =>
            data.subCategory !== "Cash" &&
            data.subCategory !== "Fixed Asset" &&
            data.subCategory !== "PPF Account" &&
            data.subCategory !== "Other Accounts",
        },
      ],
      ui: { submitButtonProps: { fullWidth: true } },
    }
  );
  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open,
  };
};
