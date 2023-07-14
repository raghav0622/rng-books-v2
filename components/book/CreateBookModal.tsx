"use client";

import { useCreateBook } from "@/core";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import {
  createSelectProps,
  createToggleButtonsProps,
} from "@/rng-form/components";
import { BookTypeOptions, NewBookSchema } from "@/schema";
import { APIFormErrorHandler, fireDate } from "@/schema-utils";
import { useFYState } from "@/state";
import dayjs from "dayjs";
import { useHotkeys } from "react-hotkeys-hook";

export const useCreateBookModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const createBook = useCreateBook();
  const [fy] = useFYState();

  const formProps = useCreateRNGForm(NewBookSchema, {
    name: "create-book-modal",
    modal: true,
    meta: { formTitle: "Create New Book" },
    initialValues: {
      name: undefined,
      type: undefined,
      openBalance: undefined,
      openDate: fireDate(fy.fyStart),
      openParticular: undefined,
      capital: false,
      group: undefined,
      nickName: undefined,
      volatile: false,
    },
    onSubmit: async (values) => {
      return await APIFormErrorHandler(async () => {
        await createBook(values);
        return {
          errors: false,
        };
      });
    },
    uiSchema: [
      { name: "name", type: "text", label: "Name", autoFocus: true },
      { name: "nickName", type: "text", label: "Nick Name (if any)" },

      {
        name: "type",
        type: "toggle-button",
        label: "Book Type",
        toggleButtonProps: { size: "small" },
        ...createToggleButtonsProps(BookTypeOptions, {
          getOptionLabel: (option) => option,
          optionModifier: (option) => option,
        }),
      },

      {
        name: "capital",
        type: "switch",
        label: "Book Group Falls Under Capital Account",
        labelOnFalse: "Book Group doesnot Falls Under Capital Account",
        renderLogic: async (formData) =>
          !formData.group || formData.group === "",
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
      {
        name: "openDate",
        type: "date",
        label: "Book Opening Date",
        minDate: dayjs(fireDate(fy.fyStart)),
        maxDate: dayjs(fireDate(fy.fyEnd)),
      },
      {
        name: "openParticular",
        type: "text",
        label: "Opening Balance Particular",
      },
      { name: "openBalance", type: "number", label: "Opening Balance" },
    ],
    ui: { submitButtonProps: { fullWidth: true } },
  });
  const { content, open } = useRNGForm(formProps);

  useHotkeys("shift+b", () => {
    open();
  });

  return {
    content,
    open,
  };
};
