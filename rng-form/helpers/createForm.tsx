"use client";

import { cloneDeep } from "lodash";
import { z } from "zod";
import { RNGFormProps } from "../types";

export function useCreateRNGForm<Schema extends z.ZodTypeAny>(
  schema: Schema,
  props: Omit<RNGFormProps<Schema>, "schema">
) {
  const obj = { schema, ...cloneDeep(props) } as RNGFormProps<Schema>;
  return obj;
}
