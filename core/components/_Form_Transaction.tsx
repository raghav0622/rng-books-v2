"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler, fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { useState } from "react";
import {
  AddTransactionSchema,
  Transaction,
  UseModalForm,
  useBookState,
  useBookTransactionAPI,
  useFYState,
} from "../api";

export function useTransactionForm(id: string): UseModalForm {
  const { getBook: get } = useBookState();
  const book = get(id);

  const { books, fyStart, fyEnd } = useFYState();
  const { transact } = useBookTransactionAPI();

  const [lastDate, setLastDate] = useState<Date | undefined>(() => {
    return book.transactionCount > 0
      ? fireDate(book.transactions[book.transactionCount - 1].date)
      : fireDate(book.openDate);
  });

  const formProps = useCreateRNGForm(
    AddTransactionSchema.omit({ type: true }),
    {
      name: "create-transaction-form",
      meta: { formTitle: "Create New Transaction" },
      modal: true,
      initialValues: {
        primaryBook: book.id,
        date: lastDate,
        secondaryBook: undefined,
        amount: undefined,
        particular: undefined,
        primaryTransactionRef: undefined,

        secondaryTransactionRef: undefined,
      },
      onSubmit: async (values) => {
        const data = await APIFormErrorHandler(async () => {
          const newTransaction = {
            ...values,
            type: values.amount > 0 ? "CR" : "DR",
            amount: values.amount > 0 ? values.amount : -values.amount,
          } as Transaction;
          const isValidDate =
            dayjs(newTransaction.date).isSame(fireDate(fyStart)) ||
            dayjs(newTransaction.date).isSame(dayjs(fireDate(fyEnd))) ||
            (dayjs(newTransaction.date).isAfter(dayjs(fireDate(fyStart))) &&
              dayjs(newTransaction.date).isBefore(dayjs(fireDate(fyEnd))));

          if (!isValidDate) {
            return {
              errors: [
                {
                  message: "Invalid Date",
                  path: "date",
                },
              ],
            };
          } else {
            setLastDate(newTransaction.date);
            transact(newTransaction);
            return {
              errors: false,
            };
          }
        });

        return data;
      },
      uiSchema: [
        { name: "primaryBook", type: "hidden" },
        {
          name: "secondaryBook",
          type: "select",
          autoFocus: true,
          label: "Link Book",
          ...createSelectProps(
            books.filter((b) => b.id !== book.id),
            {
              getOptionLabel: (option) => option.name,
              optionModifier: (option) => option.id,
              isOptionEqualToValue: (t, v) => t.id === v.id,
            }
          ),
        },
        {
          name: "date",
          type: "date",
          label: "Transaction Date",
        },
        {
          name: "amount",
          type: "number",
          label: "Amount",
        },
        {
          name: "particular",
          type: "text",
          label: "Particular if Any",
        },

        { name: "primaryTransactionRef", type: "hidden" },

        { name: "secondaryTransactionRef", type: "hidden" },
      ],
      ui: {
        submitText: "Create Transaction",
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
