import { UseModalForm } from "@/core/api/common";
import { useFYState } from "@/core/api/state";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler } from "@/schema-utils";
import { useCapitalAPI } from "../api/capital/_api";
import { CapitalSchema } from "../api/capital/_schema";

export const useUpdateCapitalModal = (): UseModalForm => {
  const { capital } = useFYState();
  const { updateCapitalBackForwawrd } = useCapitalAPI();
  const formProps = useCreateRNGForm(
    CapitalSchema.pick({
      backForward: true,
    }),
    {
      name: "update-capital-modal",
      modal: true,
      meta: { formTitle: "Update Capital Back Forward Balance" },
      initialValues: {
        backForward: capital.backForward,
      },
      onSubmit: async (values) => {
        const data = await APIFormErrorHandler(async () => {
          if (values.backForward === capital.backForward) {
            return {
              errors: [
                {
                  message: "Nothing to Update",
                },
              ],
            };
          } else {
            updateCapitalBackForwawrd(values.backForward);
          }
          return {
            errors: false,
          };
        });

        return data;
      },
      uiSchema: [
        {
          name: "backForward",
          type: "number",
          label: "Back Forward Balance",
          autoFocus: true,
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
