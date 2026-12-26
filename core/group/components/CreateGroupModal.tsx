import { useCreateRNGForm, useRNGForm } from "@/rng-form";

import { createSelectProps } from "@/rng-form/components";
import { useGroupAPI, useGroupsList } from "../_api";
import {
  CAPITAL_ACCOUNT_GROUP_ID,
  CreateGroupSchema,
  builtinGroupIdForType,
} from "../_schema";

const STATEMENT_KINDS = [
  { id: "Account" as const, name: "Balance Sheet" },
  { id: "Ledger" as const, name: "Capital A/c" },
];

export const useCreateGroupModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createGroup } = useGroupAPI();
  const { groups } = useGroupsList();

  const formProps = useCreateRNGForm(CreateGroupSchema, {
    name: "create-new-group-modal",
    modal: true,
    meta: { formTitle: "New group" },

    initialValues: {
      group: CAPITAL_ACCOUNT_GROUP_ID,
      name: "",
      description: "",
      summarize: false,
      type: "Ledger",
    },
    onSubmit: (values) => {
      createGroup({
        ...values,
        group: values.group || builtinGroupIdForType(values.type),
      });
    },
    uiSchema: [
      {
        name: "type",
        type: "select",
        label: "Statement",
        autoFocus: true,
        ...createSelectProps(STATEMENT_KINDS, {
          getOptionLabel: (option) => option.name,
          optionModifier: (option) => option.id,
          isOptionEqualToValue: (o, v) => o.id === v.id,
        }),
      },
      {
        name: "group",
        type: "select",
        label: "Inside",
        ...createSelectProps(
          groups.map((group) => ({ id: group.id, name: group.name })),
          {
            getOptionLabel: (option) => option.name,
            optionModifier: (option) => option.id,
            isOptionEqualToValue: (o, v) => o.id === v.id,
          }
        ),
      },
      { name: "name", type: "text", label: "Name", inputProps: { autoCapitalize: "words" } },
      { name: "description", type: "text", label: "Description (optional)" },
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
    ],
    ui: { submitText: "Create group" },
  });

  const { content, open } = useRNGForm(formProps);

  return {
    content,
    open,
  };
};
