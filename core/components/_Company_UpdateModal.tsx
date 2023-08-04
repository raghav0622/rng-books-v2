"use client";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIError } from "@/rng-resource";
import { UseModalForm } from "@/schema-utils";
import { Company, CreateOrUpdateCompanySchema, useUpdateCompany } from "../api";

export function useUpdateCompanyModal(company: Company): UseModalForm {
  const update = useUpdateCompany();
  const formProps = useCreateRNGForm(CreateOrUpdateCompanySchema, {
    name: "update-company-modal",
    modal: true,
    meta: { formTitle: "update Company Data" },
    initialValues: {
      name: company.name,
      email: company.email,
      mobileNumber: company.mobileNumber,
      panCard: company.panCard,
    },
    onSubmit: async (values) => {
      if (
        company.name !== values.name ||
        company.email !== values.email ||
        company.mobileNumber !== values.mobileNumber ||
        company.panCard !== values.panCard
      ) {
        await update(values, company.id);
      } else {
        close();

        throw new APIError("Nothing To Update");
      }
    },
    uiSchema: [
      { name: "name", type: "text", label: "Name", autoFocus: true },
      { name: "email", type: "text", label: "Email" },
      { name: "mobileNumber", type: "text", label: "Mobile Number" },
      { name: "panCard", type: "text", label: "Pan Card" },
    ],
    ui: { submitText: "Update Data" },
  });

  const content = useRNGForm(formProps);

  return content;
}
