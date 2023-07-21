"use client";

import { UseModalForm } from "@/core/api/common";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler } from "@/schema-utils";
import { useUpdateCompany } from "../_api";
import { Company, CreateOrUpdateCompanySchema } from "../_schema";

export function useUpdateCompanyModal(company: Company): UseModalForm {
  const update = useUpdateCompany();
  const formProps = useCreateRNGForm(CreateOrUpdateCompanySchema, {
    name: "edit-company-modal",
    modal: true,
    meta: { formTitle: "Edit Company Data" },
    initialValues: {
      name: company.name,
    },
    onSubmit: async (values) => {
      return await APIFormErrorHandler(async () => {
        if (company.name !== values.name) {
          await update(values, company.id);
        } else {
          close();

          return {
            errors: [
              {
                message: "Nothing to Update",
              },
            ],
          };
        }

        return {
          errors: false,
        };
      });
    },
    uiSchema: [{ name: "name", type: "text", label: "Name", autoFocus: true }],
    ui: { submitText: "Update Data" },
  });

  const content = useRNGForm(formProps);

  return content;
}
