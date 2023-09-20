"use client";

import { date, string } from "@/schema-utils";
import z from "zod";
import { FY } from "../fy";

export const FYLink = z.object({
  id: string,
  fyEnd: date,
  fyStart: date,
  name: string,
  companyId: string,
});

export type FYLink = z.infer<typeof FYLink>;

export const createFYLinkData = ({
  id,
  fyEnd,
  fyStart,
  name,
  companyId,
}: FY | FYLink) =>
  ({
    id,
    fyEnd,
    fyStart,
    name,
    companyId,
  } as FYLink);
