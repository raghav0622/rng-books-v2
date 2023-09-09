import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { Container } from "@mui/material";
import { z } from "zod";
import { useAddFiles } from "../api";

export const TestForm = () => {
  const { mutate } = useAddFiles();
  const formProps = useCreateRNGForm(
    z.object({
      images: z.array(z.any()),
    }),
    {
      name: "create-test-modal",
      meta: { formTitle: "Add New Image" },
      initialValues: {
        images: [],
      },
      onSubmit: async (values) => {
        if (!!values) {
          const d = values.images.map((i) => i.base64);

          await mutate(d);
        }
      },
      uiSchema: [
        {
          name: "images",
          type: "images-multi",
          label: "Documents",
          description: () => "Upload related docs.",
          autoFocus: true,
        },
      ],
      ui: { submitText: "Create Company" },
    }
  );

  const result = useRNGForm(formProps);

  return <Container maxWidth="lg">{result.content}</Container>;
};
