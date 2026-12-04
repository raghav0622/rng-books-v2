"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import {
  APIFormErrorHandler,
  UseModalForm,
  fireDate,
  isWithinDays,
} from "@/schema-utils";
import { Edit } from "@mui/icons-material";
import { IconButton } from "@mui/material";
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
      <IconButton
        onClick={open}
        size="small"
        color="primary"
        title="Edit transaction"
        aria-label="Edit transaction"
      >
        <Edit fontSize="inherit" />
      </IconButton>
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
      <IconButton
        onClick={open}
        size="small"
        color="primary"
        title="Edit transaction"
        aria-label="Edit transaction"
      >
        <Edit fontSize="inherit" />
      </IconButton>
      {content}
    </>
  );
}

export function useUpdateTransactionModal(entry: SimpleVoucher): UseModalForm {
  const { updateSimpleVoucher } = useVoucherAPI();
  const { fyStart, fyEnd } = useFYWatch();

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
          if (!isWithinDays(values.date, fireDate(fyStart), fireDate(fyEnd))) {
            return {
              errors: [{ message: "Invalid Date", path: "date" }],
            };
          }
          updateSimpleVoucher(entry, {
            ...values,
            secondaryBookType: values.secondaryBook.recordType as BookType,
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
