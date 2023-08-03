"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler } from "@/schema-utils";
import {
  Group,
  GroupSchema,
  UseModalForm,
  useGroupAPI,
  useGroupDataAPI,
} from "../api";

export const useUpdateGroupModal = (group: Group): UseModalForm => {
  const { name, capital } = group;
  const { newGroupGroup } = useGroupDataAPI();
  const { updateGroup } = useGroupAPI();
  const formProps = useCreateRNGForm(
    GroupSchema.pick({
      name: true,
      group: true,
      primary: true,
    }),
    {
      name: "update-book-group-modal",
      modal: true,
      meta: { formTitle: "Update Group Data" },
      initialValues: {
        name,
        group: capital ? "capital" : group.group,
        summarize: group.summarize,
      },
      onSubmit: async (values) => {
        return await APIFormErrorHandler(async () => {
          updateGroup(group.id, { ...values });
          return {
            errors: false,
          };
        });
      },
      uiSchema: [
        { name: "name", type: "text", label: "Name", autoFocus: true },
        {
          name: "primary",
          type: "switch",
          label: "Primary Group",
          labelOnFalse: "Not a Primary Group",
        },

        {
          name: "group",
          type: "select",
          label: "Book Group",
          ...createSelectProps(
            newGroupGroup.filter((g) => g.id !== group.id),
            {
              getOptionLabel: (option) => option.name,
              optionModifier: (option) => option.id,
              isOptionEqualToValue(option, value) {
                return option.id === value.id;
              },
            }
          ),
        },
      ],
      ui: { submitButtonProps: { fullWidth: true } },
    }
  );

  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open: () => {
      if (open) open();
    },
  };
};
