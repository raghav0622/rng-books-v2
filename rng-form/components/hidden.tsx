"use client";
import { useEffect } from "react";
import { useController } from "react-hook-form";
import { z } from "zod";
import { useRenderItemLogic } from "../helpers/useRenderItemLogic";
import { BaseItem } from "../types";

export type HiddenInputProps<Schema extends z.ZodTypeAny> = Pick<
  BaseItem<Schema>,
  "name" | "renderLogic"
> & {
  type: "hidden";
};

export function HiddenInput<Schema extends z.ZodTypeAny>({
  name,
  type,
  renderLogic,
}: HiddenInputProps<Schema>) {
  const {
    field: { value, name: givenName, onChange },
    fieldState: { error },
    formState: { isSubmitting },
  } = useController({
    name,
  });

  const { render } = useRenderItemLogic<Schema>(
    name,
    renderLogic,
    onChange,
    false
  );

  useEffect(() => {
    if (!render) {
      //@ts-expect-error
      onChange(undefined);
    }
  }, [onChange, render]);

  if (render) {
    return (
      <input
        type="hidden"
        id={givenName}
        name={givenName}
        onChange={onChange}
        disabled={isSubmitting}
        value={value}
      />
    );
  }

  return null;
}
