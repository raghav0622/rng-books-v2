"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";

import { NewLedgerSchema, useGroupDataAPI, useLedgerAPI } from "../api";

export const useCreateLedgerModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createLedger } = useLedgerAPI();
  const { newLedgerGroup } = useGroupDataAPI();

  const formProps = useCreateRNGForm(NewLedgerSchema, {
    name: "create-ledger-modal",
    modal: true,
    meta: { formTitle: "Create New ledger" },

    initialValues: {
      name: undefined,
      group: undefined,
      linkedAccount: undefined,
    },
    onSubmit: (payload) => {
      createLedger(payload);
    },
    uiSchema: [
      { name: "linkedAccount", type: "hidden" },

      {
        name: "name",
        type: "text",
        label: "Name",
        gridProps: { xs: 12 },
        autoFocus: true,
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
