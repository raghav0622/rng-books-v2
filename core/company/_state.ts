import { atomFamily } from "recoil";
import { useAtomFamilyStateAPI } from "../utils";
import { Company } from "./_schema";

export const companyAtomFamily = atomFamily<Company, string>({
  key: "comapny-data",
  default: undefined,
});

export const useCompanyStateAPI = () =>
  useAtomFamilyStateAPI(companyAtomFamily);
