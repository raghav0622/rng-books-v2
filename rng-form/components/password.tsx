import {
  TextField as MuiTextField,
  TextFieldProps as MuiTextFieldProps,
} from "@mui/material";
import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { useController } from "react-hook-form";
import { z } from "zod";
import { useRenderItemLogic } from "../helpers/useRenderItemLogic";
import { BaseItem } from "../types";

export type PasswordProps<Schema extends z.ZodTypeAny> = BaseItem<Schema> &
  Omit<MuiTextFieldProps, "name" | "label" | "description" | "type"> & {
    type: "password";
  };

export function PasswordField<Schema extends z.ZodTypeAny>({
  name,
  label,
  description,
  type,
  renderLogic,
  gridProps = { xs: 12 },
  required,
  autoFocus,
  ...rest
}: PasswordProps<Schema>) {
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

  // useEffect(() => {
  //   if (isError) {
  //     setFocus(name);
  //   }
  // }, [isError, submitCount]);

  if (render) {
    return (
      <Grid {...gridProps}>
        <MuiTextField
          id={givenName}
          type="password"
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
