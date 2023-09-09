import { BoxProps, ButtonProps } from "@mui/material";
import { Grid2Props } from "@mui/material/Unstable_Grid2"; // Grid version 2
import React from "react";
import type { Path, UseFormProps as RHUseFormProps } from "react-hook-form";
import { z } from "zod";
import { RNGFormUISchema } from "./renderer";

export type BaseItem<Schema extends z.ZodTypeAny> = {
  label: string;
  name: Path<z.infer<Schema>>;
  description?: (value: z.infer<Schema>) => string;
  renderLogic?: (formData: z.infer<Schema>) => Promise<boolean>;
} & { gridProps?: Grid2Props };

export type ErrorArray = Array<{
  message: string;
  path?: string;
}>;
export type OnSubmitResult = {
  errors:
    | false
    | Array<{
        message: string;
        path?: string;
      }>;
};

export interface RNGFormProps<Schema extends z.ZodTypeAny>
  extends Pick<BoxProps, "sx"> {
  name: string;
  schema: Schema;
  modal?: boolean;
  children?: (open: () => void) => React.ReactNode;
  initialValues?: RHUseFormProps<z.infer<Schema>>["defaultValues"];
  uiSchema: RNGFormUISchema<Schema>;
  meta?: {
    formTitle?: string;
    titleOrder?: 1 | 2 | 3 | 4 | 5 | 6;
    formDescription?: string;
    buttonSize?: "sm" | "md" | "lg";
  };
  onSubmit?: (
    values: z.infer<Schema>
  ) => Promise<void | OnSubmitResult> | void | OnSubmitResult;
  onChange?: (values: z.infer<Schema>) => Promise<void> | void;
  ui?: {
    submitText?: string;
    submitButtonProps?: ButtonProps;
    resetButton?: boolean;
    resetText?: string;
    resetsButtonProps?: ButtonProps;
  };
}
