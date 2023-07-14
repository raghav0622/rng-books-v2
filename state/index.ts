import { Company, FY } from "@/schema";
import { atom, useRecoilState } from "recoil";

export const FYDataState = atom<FY>({
  key: "fy-state",
  default: undefined,
});

export const useFYState = () => useRecoilState(FYDataState);

export const CompanyDataState = atom<Company>({
  key: "company-state",
  default: undefined,
});

export const useCompanyState = () => useRecoilState(CompanyDataState);
