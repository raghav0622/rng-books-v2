"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";

import { APIFormErrorHandler, fireDate } from "@/schema-utils";
import dayjs from "dayjs";

import { useFYState } from "@/core/api/state";
import { useBookAPI, useBookDataAPI } from "../_api";
import { LedgerSubCategoryOptions, NewLedgerSchema } from "../_schema";

export const useCreateLedgerModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createLedger } = useBookAPI();
  const { newLedgerGroup } = useBookDataAPI();
  const fy = useFYState();

  const formProps = useCreateRNGForm(NewLedgerSchema, {
    name: "create-ledger-modal",
    modal: true,
    meta: { formTitle: "Create New ledger" },

    initialValues: {
      name: undefined,
      type: "Ledger",
      subCategory: "Volatile Ledger",
      openBalance: undefined,
      openDate: fireDate(fy.fyEnd),
      openParticular: undefined,
      capital: undefined,
      group: undefined,
      primary: false,
      linkedAccount: undefined,
    },
    onSubmit: async (values) => {
      return await APIFormErrorHandler(async () => {
        createLedger(values);
        return {
          errors: false,
        };
      });
    },
    uiSchema: [
      { name: "type", type: "hidden" },
      { name: "linkedAccount", type: "hidden" },

      {
        name: "subCategory",
        type: "select",
        label: "Ledger Type",
        gridProps: { xs: 4 },
        ...createSelectProps(LedgerSubCategoryOptions, {
          getOptionLabel: (option) => option,
          optionModifier: (option) => option,
          isOptionEqualToValue: (o, v) => o == v,
        }),
      },
      {
        name: "name",
        type: "text",
        label: "Name",
        gridProps: { xs: 8 },
        autoFocus: true,
      },

      {
        name: "primary",
        type: "hidden",
      },
      {
        name: "capital",
        type: "switch",
        label: "Book Group Falls Under Capital Account",
        labelOnFalse: "Book Group doesnot Falls Under Capital Account",
        renderLogic: async (formData) => !formData.group,
      },
      {
        name: "group",
        type: "select",
        label: "Book Group",
        ...createSelectProps(newLedgerGroup, {
          getOptionLabel: (option) => option.name,
          optionModifier: (option) => option.id,
          isOptionEqualToValue(option, value) {
            return option.id === value.id;
          },
        }),
        renderLogic: async (formData) => !formData.capital,
      },
      {
        name: "openDate",
        type: "date",
        label: "Book Opening Date",
        minDate: dayjs(fireDate(fy.fyStart)),
        maxDate: dayjs(fireDate(fy.fyEnd)),
        gridProps: { xs: 6 },
      },
      {
        name: "openBalance",
        type: "number",
        label: "Opening Balance",
        gridProps: { xs: 6 },
      },
      {
        name: "openParticular",
        type: "text",
        label: "Opening Balance Particular",
      },
    ],
    ui: { submitButtonProps: { fullWidth: true } },
  });
  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open,
  };
};
