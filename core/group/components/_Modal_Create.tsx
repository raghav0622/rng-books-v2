"use client";

import { UseModalForm } from "@/core/common";
import { useFYState } from "@/core/state";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler } from "@/schema-utils";
import { useGroupAPI } from "../_api";
import { NewGroupSchema } from "../_schema";

export const useCreateGroupModal = (): UseModalForm => {
  const { create } = useGroupAPI();
  const fy = useFYState();
  const formProps = useCreateRNGForm(NewGroupSchema, {
    name: "create-book-group-modal",
    modal: true,
    meta: { formTitle: "Create New Book Group" },
    initialValues: {
      name: undefined,
      nickName: undefined,
      capital: false,
      group: undefined,
      primary: false,
    },
    onSubmit: async (values) => {
      const data = await APIFormErrorHandler(async () => {
        create(values);
        return {
          errors: false,
        };
      });

      return data;
    },
    uiSchema: [
      {
        name: "name",
        type: "text",
        label: "Name",
        autoFocus: true,
      },
      { name: "primary", type: "hidden" },
      { name: "nickName", type: "text", label: "Nick Name" },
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
        ...createSelectProps(fy.groups, {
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
