"use client";
import { z } from "zod";
import {
  DateField,
  // DateInput,
  // DependentField,
  HiddenInput,
  ImageMultiUplaod,
  // Switch,
  JSXInput,
  NumberInput,
  PasswordField,
  // Segmeneted,
  Select,
  Switch,
  TextField,
  ToggleButton,
} from "../components";
import { RNGFormItem } from "./types";

export function renderFormItem<Schema extends z.ZodTypeAny>(
  item: RNGFormItem<Schema>,
  key: string
) {
  if (item.type === "text") {
    return <TextField key={key} {...item} />;
  }
  if (item.type === "password") {
    return <PasswordField key={key} {...item} />;
  }
  if (item.type === "jsx") {
    return <JSXInput key={key} {...item} />;
  }
  if (item.type === "select") {
    return <Select key={key} {...item} />;
  }
  if (item.type === "toggle-button") {
    return <ToggleButton key={key} {...item} />;
  }
  if (item.type === "number") {
    return <NumberInput key={key} {...item} />;
  }
  if (item.type === "date") {
    return <DateField key={key} {...item} />;
  }
  if (item.type === "hidden") {
    return <HiddenInput key={key} {...item} />;
  }
  if (item.type === "switch") {
    return <Switch key={key} {...item} />;
  }
  if (item.type === "images-multi") {
    return <ImageMultiUplaod key={key} {...item} />;
  }
  return null;
}
