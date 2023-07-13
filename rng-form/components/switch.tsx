import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch as MuiSwitch,
} from "@mui/material";
import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { useController } from "react-hook-form";
import { z } from "zod";
import { useRenderItemLogic } from "../helpers/useRenderItemLogic";
import { BaseItem } from "../types";

export type SwitchProps<Schema extends z.ZodTypeAny> = BaseItem<Schema> & {
  type: "switch";
  disabled?: boolean;
  labelOnFalse: string;
};

export function Switch<Schema extends z.ZodTypeAny>({
  name,
  label,
  description,
  renderLogic,
  gridProps = { xs: 12 },
  disabled,
  labelOnFalse,
}: SwitchProps<Schema>) {
  const {
    field: { value, name: givenName, onChange, ref },
    fieldState: { error },
    formState: { isSubmitting },
  } = useController({
    name,
  });
  const { render } = useRenderItemLogic<Schema>(name, renderLogic, onChange);

  if (render) {
    return (
      <Grid {...gridProps}>
        <FormControl sx={{ width: "100%" }} error={Boolean(error?.message)}>
          <FormControlLabel
            control={
              <MuiSwitch
                id={givenName}
                name={givenName}
                checked={value}
                onChange={onChange}
                disabled={isSubmitting || disabled}
              />
            }
            label={value === true ? label : labelOnFalse}
          />
          {description || Boolean(error?.message) ? (
            <FormHelperText id="my-helper-text">
              {description
                ? description(value)
                : Boolean(error?.message)
                ? error?.message
                : undefined}
            </FormHelperText>
          ) : null}
        </FormControl>
      </Grid>
    );
  }

  return null;
}
