import {
  TextField as MuiTextField,
  TextFieldProps as MuiTextFieldProps,
} from "@mui/material";
import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { useController } from "react-hook-form";
import { z } from "zod";
import { useRenderItemLogic } from "../helpers/useRenderItemLogic";
import { BaseItem } from "../types";

export type TextFieldProps<Schema extends z.ZodTypeAny> = BaseItem<Schema> &
  Omit<MuiTextFieldProps, "name" | "label" | "description" | "type"> & {
    type: "text";
  };

export function TextField<Schema extends z.ZodTypeAny>({
  name,
  label,
  description,
  type,
  renderLogic,
  gridProps = { xs: 12 },
  required,
  autoFocus,
  ...rest
}: TextFieldProps<Schema>) {
  const {
    field: { value, name: givenName, onChange, ref },
    fieldState: { error },
    formState: { isSubmitting, isSubmitSuccessful },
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
        <MuiTextField
          id={givenName}
          inputRef={ref}
          name={givenName}
          type={type}
          onChange={onChange}
          fullWidth
          disabled={isSubmitting || rest.disabled}
          value={render ? value : undefined}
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
  } else {
    return (
      <input
        ref={ref}
        type="hidden"
        id={givenName}
        name={givenName}
        onChange={onChange}
        disabled={isSubmitting}
        value={value}
      />
    );
  }
}
