"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import {
  APIFormErrorHandler,
  UseModalForm,
  fireDate,
  isWithinDays,
} from "@/schema-utils";
import dayjs from "dayjs";
import { useAccountsList } from "../../account";
import { createWatch } from "../../group";
import { useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { useVoucherAPI } from "../_api";
import { SpecialVoucher, UpdateSpecialVoucherSchema } from "../_schema";

export function useUpdateSpecialTransactionModal(
  entry: SpecialVoucher
): UseModalForm {
  const { updateSpecialVoucher } = useVoucherAPI();
  const { fyStart, fyEnd } = useFYWatch();

  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();

  const options = [...accounts, ...ledgers]
    .filter((i) => i.id !== entry.primaryBook)
    .map((w) => createWatch(w))
    .filter((i) => i.recordType !== "group");

  const formProps = useCreateRNGForm(UpdateSpecialVoucherSchema, {
    name: "update-transaction-form",
    meta: { formTitle: entry.transacionCategory === "open" ? "Edit opening balance" : "Edit entry" },
    modal: true,
    initialValues: {
      amount: entry.amount,
      type: entry.type,
      date: fireDate(entry.date),
      particular: entry.particular,
    },
    onSubmit: async (values) =>
      await APIFormErrorHandler(async () => {
        if (!isWithinDays(values.date, fireDate(fyStart), fireDate(fyEnd))) {
          return {
            errors: [{ message: "Invalid Date", path: "date" }],
          };
        }
        updateSpecialVoucher(entry, values);
        return {
          errors: false,
        };
      }),
    uiSchema: [
      {
        name: "date",
        type: "date",
        label: "Date",
        autoFocus: true,
        minDate: dayjs(fireDate(fyStart)),
        maxDate: dayjs(fireDate(fyEnd)),
      },
      {
        name: "amount",
        type: "number",
        label: "Amount",
        inputProps: { inputMode: "decimal" },
        gridProps: { xs: 7, sm: 8 },
      },
      {
        name: "type",
        type: "select",
        label: "CR / DR",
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
  });
  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open: () => {
      if (open) open();
    },
  };
}
