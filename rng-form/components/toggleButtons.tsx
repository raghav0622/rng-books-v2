import {
  FormControl,
  FormHelperText,
  ToggleButtonGroup,
  ToggleButtonGroupProps,
  Typography,
} from "@mui/material";
import MuiToggleButton from "@mui/material/ToggleButton";
import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { useController } from "react-hook-form";
import { z } from "zod";
import { useRenderItemLogic } from "../helpers/useRenderItemLogic";
import { BaseItem } from "../types";

export type ToggleButtonsProps<Schema extends z.ZodTypeAny, Option> = Omit<
  BaseItem<Schema>,
  "label"
> & {
  // Omit<UseAutocompleteProps<Options, false, false, false>, "renderInput">
  disabled?: boolean;
  autoFocus?: boolean;
  type: "toggle-button";
  options: Option[];
  getOptionLabel: (option: Option) => string;
  optionModifier?: (option: Option) => unknown;
  label?: string;
  toggleButtonProps?: ToggleButtonGroupProps;
};

export type createToggleButtonsPropsProps<Option> = {
  getOptionLabel: (option: Option) => string;
  optionModifier?: (option: Option) => unknown;
};

export function createToggleButtonsProps<Option>(
  options: Option[],
  props: createToggleButtonsPropsProps<Option>
) {
  return { options, ...props };
}

export function ToggleButton<
  Schema extends z.ZodTypeAny,
  Option extends Record<any, any>
>({
  name,
  label,
  description,
  renderLogic,
  gridProps = { xs: 12 },
  options,
  disabled,
  getOptionLabel,
  autoFocus,
  optionModifier,
  toggleButtonProps,
}: ToggleButtonsProps<Schema, Option>) {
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
        <FormControl sx={{ width: "100%" }} error={Boolean(error?.message)}>
          {label ? (
            <Typography
              component={"label"}
              pl={2}
              htmlFor={givenName}
              variant="caption"
            >
              {label}
            </Typography>
          ) : null}
          <ToggleButtonGroup
            fullWidth
            size="large"
            disabled={disabled}
            color="primary"
            exclusive
            value={value}
            id={givenName}
            onChange={(e, n) => {
              onChange(n);
            }}
            {...toggleButtonProps}
          >
            {options.map((o) => {
              const selected =
                optionModifier !== undefined
                  ? optionModifier(o) === value
                  : o === value;
              return (
                <MuiToggleButton
                  key={getOptionLabel(o)}
                  value={
                    (optionModifier ? optionModifier(o) : o) as string | number
                  }
                  selected={selected}
                >
                  {getOptionLabel(o)}
                </MuiToggleButton>
              );
            })}
          </ToggleButtonGroup>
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
