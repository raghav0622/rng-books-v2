"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler, UseModalForm, fireDate } from "@/schema-utils";
import { useAccountsList } from "../../account";
import { WatchSchema, createWatch } from "../../group";
import { useLedgersList } from "../../ledger";
import { useVoucherAPI } from "../_api";
import {
  SimpleVoucher,
  SpecialVoucher,
  UpdateSimpleVoucherSchema,
  UpdateSpecialVoucherSchema,
} from "../_schema";

export function useUpdateTransactionModal(entry: SimpleVoucher): UseModalForm {
  const { updateSimpleVoucher } = useVoucherAPI();

  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();

  const options = [...accounts, ...ledgers]
    .filter((i) => i.id !== entry.primaryBook)
    .map((w) => createWatch(w))
    .filter((i) => i.recordType !== "group");

  const formProps = useCreateRNGForm(
    UpdateSimpleVoucherSchema.omit({
      secondaryBook: true,
      secondaryBookType: true,
    }).extend({
      secondaryBook: WatchSchema,
    }),
    {
      name: "update-transaction-form",
      meta: { formTitle: "Edit Transaction" },
      modal: true,
      initialValues: {
        amount: entry.amount,
        type: entry.type,
        date: fireDate(entry.date),
        particular: entry.particular,
        secondaryBook: options.filter((i) => i.id === entry.secondaryBook)[0],
      },
      onSubmit: async (values) =>
        await APIFormErrorHandler(async () => {
          updateSimpleVoucher(entry, {
            ...values,
            //@ts-ignore
            secondaryBookType: values.secondaryBook.recordType,
            secondaryBook: values.secondaryBook.id,
          });
          return {
            errors: false,
          };
        }),
      uiSchema: [
        {
          name: "date",
          type: "date",
          label: "Transaction Date",
          autoFocus: true,
        },
        {
          name: "amount",
          type: "number",
          label: "Amount",
          gridProps: { xs: 8 },
        },
        {
          name: "type",
          type: "select",
          label: "Transaction Type",
          gridProps: { xs: 4 },
          ...createSelectProps(["CR", "DR"], {
            getOptionLabel: (option) => option,
            optionModifier: (option) => option,
            isOptionEqualToValue(option, value) {
              return option === value;
            },
          }),
        },
        {
          name: "secondaryBook",
          type: "select",
          label: "Link Book",
          ...createSelectProps(options, {
            getOptionLabel: (option) => option.name,
            isOptionEqualToValue: (t, v) => t.id === v.id,
          }),
        },
        {
          name: "particular",
          type: "text",
          label: "Particular if Any",
        },
      ],
      ui: {
        submitText: "Update Transaction",
        submitButtonProps: { color: "primary", variant: "contained" },
      },
    }
  );
  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open: () => {
      if (open) open();
    },
  };
}

export function useUpdateSpecialTransactionModal(
  entry: SpecialVoucher
): UseModalForm {
  const { updateSpecialVoucher } = useVoucherAPI();

  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();

  const options = [...accounts, ...ledgers]
    .filter((i) => i.id !== entry.primaryBook)
    .map((w) => createWatch(w))
    .filter((i) => i.recordType !== "group");

  const formProps = useCreateRNGForm(UpdateSpecialVoucherSchema, {
    name: "update-transaction-form",
    meta: { formTitle: "Edit Transaction" },
    modal: true,
    initialValues: {
      amount: entry.amount,
      type: entry.type,
      date: fireDate(entry.date),
      particular: entry.particular,
    },
    onSubmit: async (values) =>
      await APIFormErrorHandler(async () => {
        updateSpecialVoucher(entry, values);
        return {
          errors: false,
        };
      }),
    uiSchema: [
      {
        name: "date",
        type: "date",
        label: "Transaction Date",
        autoFocus: true,
      },
      {
        name: "amount",
        type: "number",
        label: "Amount",
        gridProps: { xs: 8 },
      },
      {
        name: "type",
        type: "select",
        label: "Transaction Type",
        gridProps: { xs: 4 },
        ...createSelectProps(["CR", "DR"], {
          getOptionLabel: (option) => option,
          optionModifier: (option) => option,
          isOptionEqualToValue(option, value) {
            return option === value;
          },
        }),
      },
      {
        name: "particular",
        type: "text",
        label: "Particular if Any",
      },
    ],
    ui: {
      submitText: "Update Transaction",
      submitButtonProps: { color: "primary", variant: "contained" },
    },
  });
  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open: () => {
      if (open) open();
    },
  };
}
