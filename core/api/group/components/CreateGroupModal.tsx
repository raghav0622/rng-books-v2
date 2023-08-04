import { useCreateRNGForm, useRNGForm } from "@/rng-form";

import { createSelectProps } from "@/rng-form/components";
import { useFYWatch } from "../../state";
import { useGroupAPI, useNewGroupGroupOptions } from "../_api";
import { CreateGroupSchema } from "../_schema";

export const useCreateGroupModal = (): {
  open: () => void;
  content: React.ReactNode;
} => {
  const { createGroup } = useGroupAPI();
  // const { createDepriciationLedger } = useLedgerAPI();
  const fy = useFYWatch();
  const groupOptions = useNewGroupGroupOptions();

  const formProps = useCreateRNGForm(CreateGroupSchema, {
    name: "create-new-group-modal",
    modal: true,
    meta: { formTitle: "Create New Group" },

    initialValues: {
      group: undefined,

      name: undefined,
      description: undefined,
      summarize: undefined,
      type: "Ledger",
    },
    onSubmit: (values) => {
      const group = createGroup(values);

      // if (book.group === "Fixed Asset") {
      //   createDepriciationLedger(book);
      // }
    },
    uiSchema: [
      {
        name: "group",
        type: "select",
        label: "Account Type",
        autoFocus: true,
        ...createSelectProps(groupOptions, {
          getOptionLabel: (option) => option.name,
          optionModifier: (option) => option.id,
          isOptionEqualToValue: (o, v) => o.id == v.id,
        }),
      },
      { name: "name", type: "text", label: "Name" },
      { name: "description", type: "text", label: "Description" },
      { name: "type", type: "hidden" },
      {
        name: "summarize",
        type: "switch",
        label: "Sumamrize Group",
        labelOnFalse: "Do Not Summarize Group",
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
