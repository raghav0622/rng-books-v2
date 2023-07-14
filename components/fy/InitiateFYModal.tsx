"use client";
import { useInitiateFY } from "@/core/api";
import { Company, InitiateFYSchema, UseModalForm } from "@/core/schema";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler } from "@/schema-utils";

export function useInitiateFYModal(company: Company): UseModalForm {
  const add = useInitiateFY();
  const formProps = useCreateRNGForm(InitiateFYSchema, {
    name: "create-fy-modal",
    modal: true,
    meta: { formTitle: "Initiate Comapny Financial Year" },
    initialValues: {
      startYear: undefined,
    },
    onSubmit: async (values) => {
      return await APIFormErrorHandler(async () => {
        await add(values, company);
        return {
          errors: false,
        };
      });
    },
    uiSchema: [
      {
        name: "startYear",
        type: "number",
        label: "Starting Financial Year",
        autoFocus: true,
      },
    ],
    ui: { submitText: "Add FY" },
  });

  return useRNGForm(formProps);
}
