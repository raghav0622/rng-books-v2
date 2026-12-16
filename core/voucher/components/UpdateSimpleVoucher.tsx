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
import { Edit } from "@mui/icons-material";
import { IconButton, Tooltip } from "@mui/material";
import { useAccountAPI, useAccountsList } from "../../account";
import { WatchSchema, createWatch } from "../../group";
import { useLedgerAPI, useLedgersList } from "../../ledger";
import { useFYWatch } from "../../state";
import { useVoucherAPI } from "../_api";
import {
  BookType,
  SimpleVoucher,
  SpecialVoucher,
  UpdateSimpleVoucherSchema,
  UpdateSpecialVoucherSchema,
  Voucher,
} from "../_schema";

function useBookLocked(
  id: string | undefined,
  type: "account-book" | "ledger-book" | "capital" | undefined
) {
  const { getAccountState } = useAccountAPI();
  const { getLedgerState } = useLedgerAPI();

  if (!id || !type || type === "capital") {
    return false;
  }
  if (type === "account-book") {
    return Boolean(getAccountState(id)?.locked);
  }
  return Boolean(getLedgerState(id)?.locked);
}

/** Edit control for the transactions list (and anywhere a full voucher is shown). */
export function EditTransactionButton({
  transaction,
}: {
  transaction: Voucher;
}) {
  const fy = useFYWatch();
  const primaryLocked = useBookLocked(
    transaction.primaryBook,
    transaction.primaryBookType
  );
  const secondaryLocked = useBookLocked(
    transaction.transacionCategory === "simple"
      ? transaction.secondaryBook
      : undefined,
    transaction.transacionCategory === "simple"
      ? transaction.secondaryBookType
      : undefined
  );

  if (fy.locked || primaryLocked || secondaryLocked) {
    return null;
  }

  if (transaction.transacionCategory === "simple") {
    return <EditSimpleTransactionButton transaction={transaction} />;
  }

  return <EditSpecialTransactionButton transaction={transaction} />;
}

function EditSimpleTransactionButton({
  transaction,
}: {
  transaction: SimpleVoucher;
}) {
  const { open, content } = useUpdateTransactionModal(transaction);

  return (
    <>
      <Tooltip title="Edit entry">
      <IconButton aria-label="Edit entry"
        onClick={open}
        size="small"
        color="primary"
      >
        <Edit fontSize="inherit" />
      </IconButton>
      </Tooltip>
      {content}
    </>
  );
}

function EditSpecialTransactionButton({
  transaction,
}: {
  transaction: SpecialVoucher;
}) {
  const { open, content } = useUpdateSpecialTransactionModal(transaction);

  return (
    <>
      <Tooltip title="Edit entry">
      <IconButton aria-label="Edit entry"
        onClick={open}
        size="small"
        color="primary"
      >
        <Edit fontSize="inherit" />
      </IconButton>
      </Tooltip>
      {content}
    </>
  );
}

export function useUpdateTransactionModal(entry: SimpleVoucher): UseModalForm {
  const { updateSimpleVoucher } = useVoucherAPI();
  const { fyStart, fyEnd } = useFYWatch();

  const { accounts } = useAccountsList();
  const { ledgers } = useLedgersList();

  // Both sides of the entry can be changed; locked books cannot be picked.
  const options = [...accounts, ...ledgers]
    .filter((i) => !i.locked || i.id === entry.primaryBook || i.id === entry.secondaryBook)
    .map((w) => createWatch(w))
    .filter((i) => i.recordType !== "group");

  const formProps = useCreateRNGForm(
    UpdateSimpleVoucherSchema.omit({
      primaryBook: true,
      primaryBookType: true,
      secondaryBook: true,
      secondaryBookType: true,
    }).extend({
      primaryBook: WatchSchema,
      secondaryBook: WatchSchema,
    }),
    {
      name: "update-transaction-form",
      meta: { formTitle: "Edit entry" },
      modal: true,
      initialValues: {
        amount: entry.amount,
        type: entry.type,
        date: fireDate(entry.date),
        particular: entry.particular,
        primaryBook: options.filter((i) => i.id === entry.primaryBook)[0],
        secondaryBook: options.filter((i) => i.id === entry.secondaryBook)[0],
      },
      onSubmit: async (values) =>
        await APIFormErrorHandler(async () => {
          if (!isWithinDays(values.date, fireDate(fyStart), fireDate(fyEnd))) {
            return {
              errors: [{ message: "Invalid Date", path: "date" }],
            };
          }
          if (values.primaryBook.id === values.secondaryBook.id) {
            return {
              errors: [{ message: "Pick two different books.", path: "secondaryBook" }],
            };
          }
          updateSimpleVoucher(entry, {
            amount: values.amount,
            type: values.type,
            date: values.date,
            particular: values.particular,
            primaryBook: values.primaryBook.id,
            primaryBookType: values.primaryBook.recordType as BookType,
            secondaryBookType: values.secondaryBook.recordType as BookType,
            secondaryBook: values.secondaryBook.id,
          });
          return {
            errors: false,
          };
        }),
      uiSchema: [
        {
          name: "primaryBook",
          type: "select",
          label: "Book (primary)",
          gridProps: { xs: 12, sm: 6 },
          ...createSelectProps(options, {
            getOptionLabel: (option) => option.name,
            isOptionEqualToValue: (t, v) => t.id === v.id,
          }),
        },
        {
          name: "secondaryBook",
          type: "select",
          label: "Linked book (secondary)",
          gridProps: { xs: 12, sm: 6 },
          ...createSelectProps(options, {
            getOptionLabel: (option) => option.name,
            isOptionEqualToValue: (t, v) => t.id === v.id,
          }),
        },
        {
          name: "date",
          type: "date",
          label: "Date",
          minDate: dayjs(fireDate(fyStart)),
          maxDate: dayjs(fireDate(fyEnd)),
          gridProps: { xs: 12, sm: 4 },
        },
        {
          name: "amount",
          type: "number",
          label: "Amount",
          gridProps: { xs: 8, sm: 5 },
        },
        {
          name: "type",
          type: "select",
          label: "Type",
          gridProps: { xs: 4, sm: 3 },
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
  const { fyStart, fyEnd } = useFYWatch();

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
        label: "Transaction Date",
        autoFocus: true,
        minDate: dayjs(fireDate(fyStart)),
        maxDate: dayjs(fireDate(fyEnd)),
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
        label: "Transaction Type",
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
