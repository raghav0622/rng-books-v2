"use client";

import { UseModalForm } from "@/core/api/common";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler } from "@/schema-utils";
import { useCreateCompany } from "../_api";
import { CreateOrUpdateCompanySchema } from "../_schema";

export function useCreateCompanyModal(): UseModalForm {
  const createCompany = useCreateCompany();

  const formProps = useCreateRNGForm(CreateOrUpdateCompanySchema, {
    name: "create-company-modal",
    modal: true,
    meta: { formTitle: "Create New Company" },
    initialValues: {
      name: undefined,
    },
    onSubmit: async (values) => {
      return await APIFormErrorHandler(async () => {
        await createCompany(values);

        return {
          errors: false,
        };
      });
    },
    uiSchema: [{ name: "name", type: "text", label: "Name", autoFocus: true }],
    ui: { submitText: "Create Company" },
  });

  const result = useRNGForm(formProps);

  // useHotkeys("shift+c", () => {
  //   result.open();
  // });

  return result;
}
