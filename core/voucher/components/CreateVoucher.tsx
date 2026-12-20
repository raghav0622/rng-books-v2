"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIError } from "@/rng-resource";
import { APIFormErrorHandler, currency, fireDate, isWithinDays } from "@/schema-utils";
import dayjs from "dayjs";
import React, { memo, useRef, useState } from "react";
import { useAccountsList } from "../../account";
import { WatchSchema, createWatch } from "../../group";
import { useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { useVoucherAPI } from "../_api";
import { Book } from "../_book-api";
import { BookType, NewSimpleVoucherSchema } from "../_schema";
import { duplicateKey } from "../duplicates";

/** Values a new entry starts with when it is copied from another one. */
export type EntryPrefill = {
  date: Date;
  secondaryBook?: string | null;
  amount: number;
  type: "CR" | "DR";
  particular?: string | null;
};

export const CreateVoucherModal: React.FC<{
  book: Book;
  prefill?: EntryPrefill;
  children: (open: () => void) => React.ReactNode;
}> = ({ book, prefill, children }) => {
  const { fyStart, fyEnd } = useFYWatch();
  const { createSimpleVoucher: createVoucher, findDuplicateEntry } = useVoucherAPI();
  // The duplicate the user was already warned about; saving it again goes through.
  const warnedKey = useRef<string | null>(null);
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
      meta: { formTitle: (prefill ? "Copy entry in " : "New entry in ") + book.name },
      modal: true,
      initialValues: {
        primaryBook: createWatch(book),
        date: prefill ? fireDate(prefill.date) : lastDate,
        secondaryBook: options.find((i) => i.id === prefill?.secondaryBook),
        amount: prefill?.amount,
        particular: prefill?.particular ?? undefined,
        type: prefill?.type ?? "CR",
      },
      onSubmit: async ({ primaryBook, secondaryBook, ...values }) => {
        const data = await APIFormErrorHandler(async () => {
          if (
            !isWithinDays(values.date, fireDate(fyStart), fireDate(fyEnd))
          ) {
            return {
              errors: [
                {
                  message: "Invalid Date",
                  path: "date",
                },
              ],
            };
          } else {
            const payload = {
              ...values,
              primaryBook: primaryBook.id,
              secondaryBook: secondaryBook.id,

              primaryBookType: primaryBook.recordType as BookType,
              secondaryBookType: secondaryBook.recordType as BookType,
            };
            const key = duplicateKey(payload);
            if (warnedKey.current !== key && (await findDuplicateEntry(payload))) {
              warnedKey.current = key;
              throw new APIError(
                `${currency(values.amount).trim()} with ${secondaryBook.name} on ${dayjs(values.date).format("DD-MM-YY")} is already entered. Press Save again to add it anyway.`
              );
            }
            warnedKey.current = null;
            setLastDate(values.date);
            createVoucher(payload);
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
          label: "Date",
          autoFocus: true,
          minDate: dayjs(fireDate(fyStart)),
          maxDate: dayjs(fireDate(fyEnd)),
        },
        {
          name: "secondaryBook",
          type: "select",
          label: "Linked book",
          ...createSelectProps(options, {
            getOptionLabel: (option) => option.name,
            optionModifier: (option) => option,
            isOptionEqualToValue: (t, v) => t.id === v.id,
          }),
        },
        {
          name: "amount",
          type: "number",
          label: "Amount",
          gridProps: { xs: 7, sm: 8 },
        },
        {
          name: "type",
          type: "select",
          label: "Type",
          gridProps: { xs: 5, sm: 4 },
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
          label: "Narration (optional)",
        },
      ],
      ui: {
        submitText: "Save entry",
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
