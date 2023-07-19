"use client";

import { BookTransaction, BookTransactionSchema } from "@/core/book";
import { UseModalForm } from "@/core/common";
import { useFYState } from "@/core/state";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler, fireDate } from "@/schema-utils";
import { useTransactionAPI } from "../_api";

export function useUpdateTransactionModal(
  entry: BookTransaction
): UseModalForm {
  const { secondaryBook, amount, date, type, particular, order } = entry;
  const fy = useFYState();
  const { updateEntryInBook } = useTransactionAPI();
  const formProps = useCreateRNGForm(
    BookTransactionSchema.pick({
      amount: true,
      date: true,
      particular: true,
      secondaryBook: true,
    }),
    {
      name: "update-transaction-form",
      meta: { formTitle: "Edit Transaction" },
      modal: true,
      initialValues: {
        amount: type === "CR" ? amount : -amount,
        date: fireDate(date),
        particular: particular,
        secondaryBook: secondaryBook,
      },
      resetOnSuccess: true,
      onSubmit: async (values) =>
        await APIFormErrorHandler(async () => {
          updateEntryInBook(entry, values);
          return {
            errors: false,
          };
        }),
      uiSchema: [
        {
          name: "date",
          type: "date",
          label: "Transaction Date",
          gridProps: { xs: 12, md: 6, lg: 6 },
          autoFocus: true,
        },
        {
          name: "amount",
          type: "number",
          label: "Amount",
          gridProps: { xs: 12, md: 4, lg: 6 },
        },
        {
          name: "particular",
          type: "text",
          label: "Particular if Any",
          gridProps: { xs: 12 },
        },

        {
          name: "secondaryBook",
          type: order === 1 ? "hidden" : "select",
          label: "Link Book",
          gridProps: { xs: 12 },
          ...createSelectProps(
            fy.books.filter((b) => b.id !== entry.primaryBook),
            {
              getOptionLabel: (option) => option.name,
              optionModifier: (option) => option.id,
              isOptionEqualToValue: (t, v) => t.id === v.id,
            }
          ),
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
