import { z } from "zod";
import {
  DateFieldProps,
  // DateInputProps,
  // DependentFieldProps,
  HiddenInputProps,
  ImageMultiUploadProps,
  // SegmentedProps,
  // SelectProps,
  JSXInputProps,
  NumberInputProps,
  PasswordProps,
  SelectProps,
  SwitchProps,
  TextFieldProps,
  ToggleButtonsProps,
} from "../components";

export type RNGFormItem<Schema extends z.ZodTypeAny> =
  | TextFieldProps<Schema>
  | JSXInputProps<Schema>
  | NumberInputProps<Schema>
  | DateFieldProps<Schema>
  | SelectProps<Schema, any>
  | ToggleButtonsProps<Schema, any>
  | PasswordProps<Schema>
  | HiddenInputProps<Schema>
  | SwitchProps<Schema>
  | ImageMultiUploadProps<Schema>;

export type RNGFormUISchema<Schema extends z.ZodTypeAny> = Array<
  RNGFormItem<Schema>
>;
