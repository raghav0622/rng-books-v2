"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler } from "@/schema-utils";
import {
  NewGroupSchema,
  UseModalForm,
  useFYState,
  useGroupAPI,
  useGroupDataAPI,
} from "../api";

export const useCreateGroupModal = (): UseModalForm => {
  const { create } = useGroupAPI();
  const { newGroupGroup } = useGroupDataAPI();
  const fy = useFYState();
  const formProps = useCreateRNGForm(NewGroupSchema, {
    name: "create-book-group-modal",
    modal: true,
    meta: { formTitle: "Create New Book Group" },
    initialValues: {
      name: undefined,
      capital: false,
      group: undefined,
      primary: false,
      type: "Ledger",
    },
    onSubmit: async (values) => {
      return await APIFormErrorHandler(async () => {
        create(values);
        return {
          errors: false,
        };
      });
    },
    uiSchema: [
      {
        name: "name",
        type: "text",
        label: "Name",
        autoFocus: true,
      },
      {
        name: "primary",
        type: "switch",
        label: "Primary Group",
        labelOnFalse: "Not a Primary Group",
      },
      { name: "type", type: "hidden" },
      {
        name: "capital",
        type: "switch",
        label: "Book Group Falls Under Capital Account",
        labelOnFalse: "Book Group doesnot Falls Under Capital Account",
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
        renderLogic: async (formData) => !formData.capital,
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
