"use client";

import { UseModalForm } from "@/core/common";
import { useFYState } from "@/core/state";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler } from "@/schema-utils";
import { useGroupAPI } from "../_api";
import { Group, GroupSchema } from "../_schema";

export const useUpdateGroupModal = (group: Group): UseModalForm => {
  const { name, capital, nickName } = group;
  const { groups } = useFYState();
  const { updateGroup } = useGroupAPI();
  const formProps = useCreateRNGForm(
    GroupSchema.pick({
      name: true,
      nickName: true,
      capital: true,
      group: true,
    }),
    {
      name: "update-book-group-modal",
      modal: true,
      meta: { formTitle: "Update Group Data" },
      initialValues: { capital, name, nickName, group: group.group },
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
        { name: "nickName", type: "text", label: "Nick Name" },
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
          ...createSelectProps(
            groups.filter((g) => g.id !== group.id),
            {
              getOptionLabel: (option) => option.name,
              optionModifier: (option) => option.id,
              isOptionEqualToValue(option, value) {
                return option.id === value.id;
              },
            }
          ),
          renderLogic: async (formData) => !formData.capital,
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
