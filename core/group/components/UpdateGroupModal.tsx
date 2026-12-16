import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { createSelectProps } from "@/rng-form/components";
import { APIError } from "@/rng-resource";
import { APIFormErrorHandler, UseModalForm } from "@/schema-utils";
import { useGroupAPI, useGroupsList } from "../_api";
import {
  Group,
  UpdateGroupSchema,
  builtinGroupIdForType,
  groupContains,
  isBuiltinGroupId,
} from "../_schema";

export const useUpdateGroupModal = (group: Group): UseModalForm => {
  const { updateGroupState } = useGroupAPI();
  const { groups } = useGroupsList();
  const groupOptions = groups.filter(
    (option) =>
      option.type === group.type && !groupContains(group, option.id)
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
        if (isBuiltinGroupId(group.id)) {
          throw new APIError("Built-in groups cannot be edited.");
        }
        if (
          groups.some(
            (item) => item.id !== group.id && item.name === values.name
          )
        ) {
          throw new APIError("Group Name already in use!");
        }
        if (/^(balance sheet|capital a\/?c)$/i.test((values.name || "").trim())) {
          throw new APIError("That name is reserved for a built-in group.");
        }
        if (values.group && groupContains(group, values.group)) {
          throw new APIError("A group cannot sit inside itself.");
        }
        updateGroupState(group.id, () => ({
          ...values,
          group: values.group || builtinGroupIdForType(group.type),
        }));
        return {
          errors: false,
        };
      });

      return data;
    },
    uiSchema: [
      { name: "name", type: "text", label: "Name", autoFocus: true },
      {
        name: "description",
        type: "text",
        label: "Description (optional)",
      },
      {
        name: "summarize",
        type: "switch",
        label: "Show as one total line in statements",
        labelOnFalse: "Show every book in statements",
        // The switch passes its own on/off value here.
        description: ((on: unknown) =>
          on
            ? "Balance Sheet / Capital A/c shows only this group's total, and the group gets its own small statement below."
            : "Each book of this group gets its own line in Balance Sheet / Capital A/c. No separate statement.") as never,
      },
      {
        name: "group",
        type: "select",
        label: "Inside",
        ...createSelectProps(
          groupOptions.map((option) => ({
            id: option.id,
            name: option.name,
          })),
          {
            getOptionLabel: (option) => option.name,
            optionModifier: (option) => option.id,
            isOptionEqualToValue: (o, v) => o.id === v.id,
          }
        ),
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
