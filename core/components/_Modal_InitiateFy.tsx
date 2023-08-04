"use client";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler, UseModalForm } from "@/schema-utils";
import { Company, CreateFYSchema, useCreateFY } from "../api";

export function useInitiateFYModal(company: Company): UseModalForm {
  const add = useCreateFY();
  const formProps = useCreateRNGForm(CreateFYSchema, {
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
      {
        name: "capitalBackForward",
        type: "number",
        label: "Capital Back Forward",
      },
    ],
    ui: { submitText: "Add FY" },
  });

  return useRNGForm(formProps);
}
