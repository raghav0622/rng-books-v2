"use client";

import { boolean, date, string } from "@/schema-utils";
import z from "zod";
import { FY } from "../fy";

export const FYLink = z.object({
  id: string,
  fyEnd: date,
  fyStart: date,
  name: string,
  companyId: string,
  locked: boolean.optional(),
});

export type FYLink = z.infer<typeof FYLink>;

export const createFYLinkData = ({
  id,
  fyEnd,
  fyStart,
  name,
  companyId,
  locked,
}: FY | FYLink) => {
  const link = {
    id,
    fyEnd,
    fyStart,
    name,
    companyId,
  } as FYLink;

  if (typeof locked === "boolean") {
    link.locked = locked;
  }

  return link;
};
