import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { DatePickerProps, DesktopDatePicker } from "@mui/x-date-pickers";
import dayjs from "dayjs";
import { useController } from "react-hook-form";
import { z } from "zod";
import { useRenderItemLogic } from "../helpers/useRenderItemLogic";
import { BaseItem } from "../types";

export type DateFieldProps<Schema extends z.ZodTypeAny> = BaseItem<Schema> &
  Omit<DatePickerProps<any>, "name" | "label" | "description" | "type"> & {
    type: "date";
  };

export function DateField<Schema extends z.ZodTypeAny>({
  name,
  label,
  description,
  type,
  renderLogic,
  gridProps = { xs: 12 },
  autoFocus,
  ...rest
}: DateFieldProps<Schema>) {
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
        <DesktopDatePicker
          disableOpenPicker
          slotProps={{
            textField: {
              id: givenName,
              name: givenName,
              sx: { width: "100% !important" },
              error: Boolean(error?.message),
              helperText: description
                ? description(value)
                : Boolean(error?.message)
                ? error?.message
                : undefined,
              fullWidth: true,
            },
          }}
          inputRef={ref}
          onChange={(date) => {
            //@ts-expect-error
            onChange(dayjs(date).toDate());
          }}
          disabled={isSubmitting || rest.disabled}
          value={dayjs(value) || undefined}
          label={label}
          format="MM/DD/YY"
          {...rest}
        />
      </Grid>
    );
  }

  return null;
}
