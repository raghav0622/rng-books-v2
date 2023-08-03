"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import {
  CreateGroupSchema,
  UseModalForm,
  useGroupAPI,
  useGroupDataAPI,
} from "../api";

export const useCreateGroupModal = (): UseModalForm => {
  const { create } = useGroupAPI();
  const { newGroupGroup } = useGroupDataAPI();
  const formProps = useCreateRNGForm(CreateGroupSchema, {
    name: "create-ledger-group-modal",
    modal: true,
    meta: { formTitle: "Create New Ledger Group" },
    initialValues: {
      name: undefined,
      group: undefined,
      summarize: false,
    },
    onSubmit: async (values) => {
      create(values);
    },
    uiSchema: [
      {
        name: "name",
        type: "text",
        label: "Name",
        autoFocus: true,
      },
      {
        name: "group",
        type: "select",
        label: "Book Group",
        ...createSelectProps(newGroupGroup, {
          getOptionLabel: (option) => option.name,
          optionModifier: (option) => option.id,
          isOptionEqualToValue(option, value) {
            return option.id === value.id;
          },
        }),
      },
      {
        name: "summarize",
        type: "switch",
        label: "Summarize Group",
        labelOnFalse: "Do not Summarize Group",
      },
    ],
    ui: { submitButtonProps: { fullWidth: true } },
  });

  const { content, open } = useRNGForm(formProps);
  return {
    content,
    open: () => {
      if (open) open();
    },
  };
};
