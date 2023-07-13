"use client";
import { TextField, TextFieldProps } from "@mui/material";
import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { useController } from "react-hook-form";
import { z } from "zod";
import { useRenderItemLogic } from "../helpers/useRenderItemLogic";
import { BaseItem } from "../types";

export type NumberInputProps<Schema extends z.ZodTypeAny> = BaseItem<Schema> &
  Omit<TextFieldProps, "name" | "label" | "description" | "type"> & {
    type: "number";
  };

export function NumberInput<Schema extends z.ZodTypeAny, undefined>({
  name,
  label,
  description,
  type,
  renderLogic,
  gridProps = { xs: 12 },
  required,
  autoFocus,
  ...rest
}: NumberInputProps<Schema>) {
  const {
    field: { value, name: givenName, onChange, ref },
    fieldState: { error },
    formState: { isSubmitting },
  } = useController({
    name,
  });

  const { render } = useRenderItemLogic<Schema>(
    name,
    renderLogic,
    onChange,
    autoFocus
  );

  if (render) {
    return (
      <Grid {...gridProps}>
        <TextField
          type="number"
          id={givenName}
          inputRef={ref}
          name={givenName}
          onChange={onChange}
          fullWidth
          disabled={isSubmitting || rest.disabled}
          value={value || ""}
          error={Boolean(error?.message)}
          label={label}
          helperText={
            description
              ? description(value)
              : Boolean(error?.message)
              ? error?.message
              : undefined
          }
          {...rest}
        />
      </Grid>
    );
  }

  return null;
}
