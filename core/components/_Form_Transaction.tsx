"use client";

import { useBookState } from "@/core/api";
import { UseModalForm } from "@/core/api/common";
import { useFYState } from "@/core/api/state";
import { useTransactionAPI } from "@/core/api/transaction/_api";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler, fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import { useState } from "react";
import { AddTransactionSchema, Transaction } from "../api/transaction/_schema";

export function useTransactionForm(id: string): UseModalForm {
  const { getBook: get } = useBookState();
  const book = get(id);

  const { books, fyStart, fyEnd } = useFYState();
  const { transact } = useTransactionAPI();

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
          name: "date",
          type: "date",
          label: "Transaction Date",
          gridProps: { xs: 12, md: 6, lg: 2 },
          autoFocus: true,
        },
        {
          name: "secondaryBook",
          type: "select",
          label: "Link Book",
          gridProps: { xs: 12, md: 6, lg: 4 },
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
