"use client";

import { boolean, date, number, string } from "@/schema-utils";
import z from "zod";
import { FY } from "../fy";

export const FYLink = z.object({
  id: string,
  finalizedAndLocked: boolean,
  fyEnd: date,
  fyStart: date,
  name: string,
  order: number,
  companyId: string,
});

export type FYLink = z.infer<typeof FYLink>;

export const createFYLinkData = ({
  id,
  finalizedAndLocked,
  fyEnd,
  fyStart,
  name,
  companyId,
  order,
}: FY | FYLink) =>
  ({
    id,
    finalizedAndLocked,
    fyEnd,
    fyStart,
    name,
    companyId,
    order,
  } as FYLink);
