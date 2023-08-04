import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIFormErrorHandler, UseModalForm } from "@/schema-utils";
import { useGroupAPI, useNewGroupGroupOptions } from "../_api";
import { Group, UpdateGroupSchema } from "../_schema";

export const useUpdateGroupModal = (group: Group): UseModalForm => {
  const { updateGroupState } = useGroupAPI();
  const groupOptions = useNewGroupGroupOptions().filter(
    (i) => i.id !== group.id
  );

  const formProps = useCreateRNGForm(UpdateGroupSchema, {
    name: "update-Group-data-modal",
    modal: true,
    meta: { formTitle: `Group Data - ${group.name}` },
    initialValues: {
      ...group,
    },
    onSubmit: async (values) => {
      const data = await APIFormErrorHandler(async () => {
        updateGroupState(group.id, () => values);
        return {
          errors: false,
        };
      });

      return data;
    },
    uiSchema: [
      { name: "name", type: "text", label: "Name", autoFocus: true },
      { name: "description", type: "text", label: "Description" },
      {
        name: "summarize",
        type: "switch",
        label: "Sumamrize Group",
        labelOnFalse: "Do Not Summarize Group",
      },
      {
        name: "group",
        type: "select",
        label: "Group",
        ...createSelectProps(groupOptions, {
          getOptionLabel: (option) => option.name,
          optionModifier: (option) => option.id,
          isOptionEqualToValue: (o, v) => o.id == v.id,
        }),
      },
    ],
    ui: { submitButtonProps: { fullWidth: true } },
  });
  const { open, content } = useRNGForm(formProps);

  return {
    open: () => {
      if (open) open();
    },
    content,
  };
};
