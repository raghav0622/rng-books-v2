"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler, fireDate } from "@/schema-utils";
import dayjs from "dayjs";
import React, { memo, useState } from "react";
import { useAccountsList } from "../../account";
import { WatchSchema, createWatch } from "../../group";
import { useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { useVoucherAPI } from "../_api";
import { Book } from "../_book-api";
import { NewSimpleVoucherSchema } from "../_schema";

export const CreateVoucherModal: React.FC<{
  book: Book;
  children: (open: () => void) => React.ReactNode;
}> = ({ book, children }) => {
  const { fyStart, fyEnd } = useFYWatch();
  const { createSimpleVoucher: createVoucher } = useVoucherAPI();
  const [lastDate, setLastDate] = useState(
    fireDate(book.lastTransactionDate || fyStart)
  );
  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();

  const options = [...accounts, ...ledgers]
    .filter((i) => i.id !== book.id)
    .map((w) => createWatch(w))
    .filter((i) => i.recordType !== "group");

  const formProps = useCreateRNGForm(
    NewSimpleVoucherSchema.omit({
      primaryBookType: true,
      secondaryBook: true,
      primaryBook: true,
      secondaryBookType: true,
    }).extend({
      primaryBook: WatchSchema,
      secondaryBook: WatchSchema,
    }),
    {
      name: `create-voucher-form`,
      meta: { formTitle: "Create Transaction Voucher for " + book.name },
      modal: true,
      initialValues: {
        primaryBook: createWatch(book),
        date: lastDate,
        secondaryBook: undefined,
        amount: undefined,
        particular: undefined,
        type: "CR",
      },
      onSubmit: async ({ primaryBook, secondaryBook, ...values }) => {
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
            createVoucher({
              ...values,
              primaryBook: primaryBook.id,
              secondaryBook: secondaryBook.id,

              //@ts-ignore
              primaryBookType: primaryBook.recordType,

              //@ts-ignore
              secondaryBookType: secondaryBook.recordType,
            });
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
            optionModifier: (option) => option,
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
        submitText: "Create Transaction",
        submitButtonProps: { color: "primary", variant: "contained" },
      },
    }
  );

  const { content, open } = useRNGForm(formProps);
  return (
    <>
      {children(open)}
      {content}
    </>
  );
};

export const TransactionModal = memo(CreateVoucherModal);
