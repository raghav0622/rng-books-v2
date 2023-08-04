"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { UseModalForm } from "@/schema-utils";
import { CreateOrUpdateCompanySchema, useCreateCompany } from "../api";

export function useCreateCompanyModal(): UseModalForm {
  const createCompany = useCreateCompany();

  const formProps = useCreateRNGForm(CreateOrUpdateCompanySchema, {
    name: "create-company-modal",
    modal: true,
    meta: { formTitle: "Create New Company" },

    initialValues: {
      name: undefined,
      email: undefined,
      mobileNumber: undefined,
      panCard: undefined,
    },
    onSubmit: async (values) => {
      await createCompany(values);
    },
    uiSchema: [
      { name: "name", type: "text", label: "Name", autoFocus: true },
      { name: "email", type: "text", label: "Email" },
      { name: "mobileNumber", type: "text", label: "Mobile Number" },
      { name: "panCard", type: "text", label: "Pan Card" },
    ],
    ui: { submitText: "Create Company" },
  });

  const result = useRNGForm(formProps);

  // useHotkeys("shift+c", () => {
  //   result.open();
  // });

  return result;
}
