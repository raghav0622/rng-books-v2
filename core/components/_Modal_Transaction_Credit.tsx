"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler, fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import React, { Dispatch, SetStateAction, memo } from "react";
import {
  AddTransactionSchema,
  Book,
  useBookTransactionAPI,
  useFYState,
} from "../api";

export const TransactionModalComponent: React.FC<{
  book: Book;
  type: "CR" | "DR";
  options: Book[];
  lastDate: Date | undefined;
  setLastDate: Dispatch<SetStateAction<Date | undefined>>;
  children: (open: () => void) => React.ReactNode;
}> = ({ book, children, lastDate, options, setLastDate, type }) => {
  const { fyStart, fyEnd } = useFYState();
  const { transact } = useBookTransactionAPI();

  const formProps = useCreateRNGForm(AddTransactionSchema, {
    name: `create-${type}-transaction-form`,
    meta: { formTitle: type + " Transaction - " + book.name },
    modal: true,
    initialValues: {
      primaryBook: book.id,
      date: lastDate,
      secondaryBook: undefined,
      amount: undefined,
      particular: undefined,
      primaryTransactionRef: undefined,
      secondaryTransactionRef: undefined,
      type: type,
    },
    onSubmit: async (values) => {
      const data = await APIFormErrorHandler(async () => {
        const isValidDate =
          dayjs(values.date).isSame(fireDate(fyStart)) ||
          dayjs(values.date).isSame(dayjs(fireDate(fyEnd))) ||
          (dayjs(values.date).isAfter(dayjs(fireDate(fyStart))) &&
            dayjs(values.date).isBefore(dayjs(fireDate(fyEnd))));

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
          setLastDate(values.date);
          transact(values);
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
        ...createSelectProps(options, {
          getOptionLabel: (option) => option.name,
          optionModifier: (option) => option.id,
          isOptionEqualToValue: (t, v) => t.id === v.id,
          groupBy(option) {
            if (option.type === "Account") {
              return option.subCategory;
            } else {
              return option.type;
            }
          },
        }),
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
  });

  const { content, open } = useRNGForm(formProps);
  return (
    <>
      {children(open)}
      {content}
    </>
  );
};

export const TransactionModal = memo(TransactionModalComponent);
