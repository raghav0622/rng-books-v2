import { Autocomplete, TextField } from "@mui/material";
import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { useEffect, useState } from "react";
import { useController } from "react-hook-form";
import { z } from "zod";
import { useRenderItemLogic } from "../helpers/useRenderItemLogic";
import { BaseItem } from "../types";

export type SelectProps<
  Schema extends z.ZodTypeAny,
  Option
> = BaseItem<Schema> & {
  // Omit<UseAutocompleteProps<Options, false, false, false>, "renderInput">
  disabled?: boolean;
  autoFocus?: boolean;
  type: "select";
  options: Option[];
} & createSelectPropsProps<Option>;

export type createSelectPropsProps<Option> = {
  getOptionLabel: (option: Option) => string;
  optionModifier?: (option: Option) => unknown;
  groupBy?: (option: Option) => string;
  isOptionEqualToValue: (option: Option, value: Option) => boolean;
};

export function createSelectProps<Option>(
  options: Option[],
  props: createSelectPropsProps<Option>
) {
  return { options, ...props };
}

export function Select<
  Schema extends z.ZodTypeAny,
  Options extends Record<any, any>
>({
  name,
  label,
  description,
  type,
  renderLogic,
  gridProps = { xs: 12 },
  options,
  getOptionLabel,
  autoFocus,
  optionModifier,
  isOptionEqualToValue,
  groupBy,
  ...rest
}: SelectProps<Schema, Options>) {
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
  const [inputValue, setInputValue] = useState("");
  const [option, setOption] = useState<Options | null>(null);

  useEffect(() => {
    if (!!value && isSubmitSuccessful) {
      const selectedOption = options.filter(
        (option) => value === (optionModifier ? optionModifier(option) : option)
      );

      if (selectedOption.length > 0) {
        setOption(selectedOption[0]);
        setInputValue(getOptionLabel(selectedOption[0]));
      } else {
        setOption(null);
        setInputValue("");
      }
    } else {
      setOption(null);
      setInputValue("");
    }

    return () => {
      setOption(null);
      setInputValue("");
    };
  }, [isSubmitSuccessful]);

  useEffect(() => {
    let selectedOption;
    if (typeof value === "object" && !Array.isArray(value) && value !== null) {
      //@ts-ignore
      selectedOption = options.filter((option) => value.id === option.id)[0];
    } else {
      selectedOption = options.filter(
        (option) => value === (optionModifier ? optionModifier(option) : option)
      )[0];
    }

    if (selectedOption) {
      setOption(selectedOption);
      setInputValue(getOptionLabel(selectedOption));
    } else {
      setOption(null);
      setInputValue("");
    }

    return () => {
      setOption(null);
      setInputValue("");
    };
  }, []);

  useEffect(() => {
    console.log(option);
    if (!!option) {
      //@ts-expect-error
      onChange(optionModifier ? optionModifier(option) : option);
      setInputValue(getOptionLabel(option));
    } else {
      //@ts-expect-error
      onChange(undefined);
    }
  }, [option]);

  useEffect(() => {
    if (options.length === 1) {
      setOption(options[0]);
      setInputValue(getOptionLabel(options[0]));
    }
  }, []);

  if (render) {
    return (
      <Grid {...gridProps}>
        <Autocomplete
          id={givenName}
          onChange={(e, n) => {
            setOption(n);
          }}
          value={option}
          options={options}
          noOptionsText={"No Options to Select"}
          getOptionLabel={getOptionLabel}
          groupBy={groupBy}
          renderInput={(params) => (
            <TextField
              {...params}
              error={Boolean(error?.message)}
              label={label}
              inputRef={ref}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
              }}
              helperText={
                description
                  ? description(value)
                  : Boolean(error?.message)
                  ? error?.message
                  : undefined
              }
            />
          )}
          fullWidth
          isOptionEqualToValue={
            option === null ? undefined : isOptionEqualToValue
          }
          disabled={isSubmitting || rest.disabled}
          {...rest}
        />
      </Grid>
    );
  }

  return null;
}
