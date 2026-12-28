import { z } from "zod";
import { RNGFormProps } from "../types";

/** Ties a form's fields to the shape of its values. */
export function useCreateRNGForm<Schema extends z.ZodTypeAny>(
  schema: Schema,
  props: Omit<RNGFormProps<Schema>, "schema">
) {
  return { schema, ...props } as RNGFormProps<Schema>;
}
