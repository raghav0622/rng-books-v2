"use client";

import { Company } from "../company";
import { FY } from "../fy";
import { useYearContext } from "../year/context";

export const useFYWatch = () => {
  const { fy } = useYearContext();
  if (!fy) {
    throw new Error("Financial year is not ready");
  }
  return fy;
};

export const useCompanyWatch = () => {
  const { company } = useYearContext();
  if (!company) {
    throw new Error("Company is not ready");
  }
  return company;
};

export const useOptionalFYWatch = () => useYearContext().fy;

export type FYWithCompany = FY & { company: Company };