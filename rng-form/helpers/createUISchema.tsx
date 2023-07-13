"use client";

import { z } from "zod";
import { RNGFormUISchema } from "../renderer";

export function useCreateUISchema<Schema extends z.ZodTypeAny>(
  schema: Schema,
  form: RNGFormUISchema<Schema>
) {
  return { schema, form };
}

export function createUISchema<Schema extends z.ZodTypeAny>(
  schema: Schema,
  form: RNGFormUISchema<Schema>
) {
  return { schema, form };
}
