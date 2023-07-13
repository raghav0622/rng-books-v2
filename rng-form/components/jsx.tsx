"use client";
import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { z } from "zod";
import { BaseItem } from "../types";

export type JSXInputProps<Schema extends z.ZodTypeAny> = Omit<
  BaseItem<Schema>,
  "label" | "description" | "name"
> & {
  name: string;
  type: "jsx";
  children: React.ReactNode;
};

export function JSXInput<Schema extends z.ZodTypeAny>({
  renderLogic,
  children,
  gridProps = { xs: 12 },
}: JSXInputProps<Schema>) {
  const render = true;
  // const { render } = useRenderItemLogic<Schema>(
  //   name,
  //   renderLogic,
  //   onChange,
  //   autoFocus
  // );

  if (render) {
    return <Grid {...gridProps}>{children}</Grid>;
  }

  return null;
}
