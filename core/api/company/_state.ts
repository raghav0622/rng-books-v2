import { cleanEmpty } from "@/schema-utils";
import { atomFamily, useRecoilCallback } from "recoil";
import { Company } from "./_schema";

export const companyAtomFamily = atomFamily<Company, string>({
  key: "comapny-data",
  default: undefined,
});

export const useCompanyStateAPI = () => {
  const setCompany = useRecoilCallback(
    ({ set }) =>
      (id: string, data: Company) => {
        set(companyAtomFamily(id), cleanEmpty(data));
      }
  );

  const getCompany = useRecoilCallback(({ snapshot }) => (id: string) => {
    return snapshot.getLoadable(companyAtomFamily(id)).contents as Company;
  });

  const resetCompany = useRecoilCallback(({ reset }) => (id: string) => {
    reset(companyAtomFamily(id));
  });

  const populateCompany = (data: Company) => setCompany(data.id, data);

  return {
    setCompany,
    getCompany,
    resetCompany,
    populateCompany,
  };
};
