"use client";

import { deleteDoc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useFirestore } from "@/core/firebase";
import { deleteYearBills, useBillStorage } from "../bills/_api";
import { deleteYearData } from "../year/io";
import { forgetYear, needAllSent } from "../year/sessions";
import { reportSaveFailed } from "../year/saveFailed";

import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIError } from "@/rng-resource";
import { APIFormErrorHandler, UseModalForm } from "@/schema-utils";
import { v4 as uuidv4 } from "uuid";
import { useCurrentUserStrict } from "../auth";
import { useSignIn } from "../auth/signIn";
import { assertDocOwnedByUser } from "../ownership";
import { CreateFYSchema, FY, useCreateFY } from "../fy";
import { useCompanyResource, useFYResource } from "../resources";
import {
  Company,
  CreateOrUpdateCompany,
  CreateOrUpdateCompanySchema,
} from "./_schema";
import { companiesOf } from "./list";

export function useValidateCreateOrUpdateCompany() {
  const existingCompanies = useCompanyList();

  return async function (payload: CreateOrUpdateCompany, excludeId?: string) {
    const nameTaken = existingCompanies.some(
      (val) => val.name === payload.name && val.id !== excludeId
    );

    if (nameTaken) {
      throw new APIError("Company Name already in use!", "name");
    }

    return payload;
  };
}

/** Waits (as Suspense does) only where neither this device nor the server has told them yet. */
export const useCompanyList = () => {
  const db = useFirestore();
  const companies = companiesOf(useCurrentUserStrict().id);
  const { confirmed } = useSignIn();
  const list = useSyncExternalStore(companies.subscribe, companies.get, companies.get);
  if (confirmed) companies.connect(db);
  if (!list) throw companies.ready;
  return list;
};

/** The same without waiting: none as long as this device does not know them. `fresh` asks the server for news. */
export const useKnownCompanies = (fresh = false): Company[] => {
  const db = useFirestore();
  const companies = companiesOf(useCurrentUserStrict().id);
  const { confirmed } = useSignIn();
  const list = useSyncExternalStore(companies.subscribe, companies.get, companies.get);
  useEffect(() => {
    if (confirmed && fresh) companies.connect(db);
  }, [companies, confirmed, db, fresh]);
  return list ?? NONE;
};
const NONE: Company[] = [];

/** The company of each year, by the year's id. */
export const useYearNames = () => {
  const companies = useKnownCompanies();
  return useMemo(() => new Map(companies.flatMap(({ name, fy }) => (fy ?? []).map((year) => [year.id, name] as const))), [companies]);
};

export const useCreateCompany = () => {
  const { getRef } = useCompanyResource();
  const validate = useValidateCreateOrUpdateCompany();
  const { id: userId } = useCurrentUserStrict();

  return async (payload: CreateOrUpdateCompany): Promise<Company> => {
    const data = await validate(payload);

    const updatedPayload = {
      id: uuidv4(),
      userId,
      fy: [],
      ...data,
    } as Company;

    // The list shows it at once; the server is told behind it.
    void setDoc(getRef(updatedPayload.id), updatedPayload).catch(reportSaveFailed);

    return updatedPayload;
  };
};

export const useUpdateCompany = () => {
  const { getRef: getRefByID } = useCompanyResource();
  const validate = useValidateCreateOrUpdateCompany();
  const { id: userId } = useCurrentUserStrict();

  return async (payload: CreateOrUpdateCompany, id: string): Promise<void> => {
    await validate(payload, id);

    const companyRef = getRefByID(id);
    const snap = await getDoc(companyRef);
    if (!snap.exists()) {
      throw new APIError("The company could not be read.");
    }
    assertDocOwnedByUser((snap.data() as Company).userId, userId);

    void updateDoc(companyRef, { ...payload }).catch(reportSaveFailed);
  };
};

export const useDeleteCompany = () => {
  const { getRef: getRefByID } = useCompanyResource();
  const { getRef: getFYRef } = useFYResource();
  const { id: userId } = useCurrentUserStrict();
  const db = useFirestore();
  const storage = useBillStorage();

  return async (id: string): Promise<void> => {
    // Nothing may still be on its way into a year that is being deleted.
    await needAllSent(userId, db);
    const companyRef = getRefByID(id);
    const snap = await getDoc(companyRef);
    if (!snap.exists()) {
      throw new APIError("The company could not be read.");
    }
    const company = snap.data() as Company;
    assertDocOwnedByUser(company.userId, userId);

    // Its years go first (same as deleting a year), so none is left without a company.
    for (const year of company.fy ?? []) {
      const yearRef = getFYRef(year.id);
      const yearSnap = await getDoc(yearRef);
      if (!yearSnap.exists()) {
        continue;
      }
      assertDocOwnedByUser((yearSnap.data() as FY).userId, userId);
      await deleteYearBills(storage, userId, year.id);
      await deleteYearData(db, year.id, userId);
      await deleteDoc(yearRef);
      await forgetYear(userId, year.id);
    }

    await deleteDoc(companyRef);
  };
};

const PAN = { maxLength: 14, autoCapitalize: "characters", spellCheck: false, style: { textTransform: "uppercase" } } as const;

export function useUpdateCompanyModal(company: Company): UseModalForm {
  const update = useUpdateCompany();
  const formProps = useCreateRNGForm(CreateOrUpdateCompanySchema, {
    name: "update-company-modal",
    modal: true,
    meta: { formTitle: "Edit company" },
    initialValues: {
      name: company.name,
      panCard: company.panCard,
    },
    onSubmit: async (values) => {
      if (company.name === values.name && company.panCard === values.panCard) {
        throw new APIError("Nothing To Update");
      }

      await update(values, company.id);
    },
    uiSchema: [
      { name: "name", type: "text", label: "Name", autoFocus: true, inputProps: { autoCapitalize: "words" } },
      { name: "panCard", type: "text", label: "PAN", inputProps: PAN },
    ],
  });

  const content = useRNGForm(formProps);

  return content;
}

export function useCreateCompanyModal(): UseModalForm {
  const createCompany = useCreateCompany();

  const formProps = useCreateRNGForm(CreateOrUpdateCompanySchema, {
    name: "create-company-modal",
    modal: true,
    meta: { formTitle: "New company" },

    initialValues: {
      name: undefined,
      panCard: undefined,
    },
    onSubmit: async (values) => {
      await createCompany(values);
    },
    uiSchema: [
      { name: "name", type: "text", label: "Name", autoFocus: true, inputProps: { autoCapitalize: "words" } },
      { name: "panCard", type: "text", label: "PAN", inputProps: PAN },
    ],
    ui: { submitText: "Create company" },
  });

  const result = useRNGForm(formProps);

  // useHotkeys("shift+c", () => {
  //   result.open();
  // });

  return result;
}

export function useAddFYModal(company: Company): UseModalForm {
  const add = useCreateFY();
  const formProps = useCreateRNGForm(CreateFYSchema, {
    name: "create-fy-modal",
    modal: true,
    meta: { formTitle: "New financial year" },
    initialValues: {
      startYear: undefined,
    },
    onSubmit: async (values) => {
      return await APIFormErrorHandler(async () => {
        await add(values, company);
        return {
          errors: false,
        };
      });
    },
    uiSchema: [
      {
        name: "startYear",
        type: "number",
        label: "Starts in, e.g. 2026",
        inputProps: { inputMode: "numeric" },
        autoFocus: true,
      },
      {
        name: "capitalBackForward",
        type: "number",
        label: "Opening capital",
      },
    ],
    ui: { submitText: "Start year" },
  });

  return useRNGForm(formProps);
}
