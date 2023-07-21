"use client";
import { UseModalForm } from "@/core/api/common";
import { Company } from "@/core/api/company";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler } from "@/schema-utils";
import { useInitiateFY } from "../api/fy/_api";
import { InitiateFYSchema } from "../api/fy/_schema";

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
