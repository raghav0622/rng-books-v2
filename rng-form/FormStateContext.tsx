import React, { useContext } from "react";

export const FormStateContext = React.createContext<
  | {
      formVisible: boolean;
    }
  | undefined
>(undefined);

export const useFormStateContext = () => {
  const formState = useContext(FormStateContext);

  if (!formState) {
    throw new Error("Form State Not Defined");
  }

  return formState;
};

export const useFormState = () => {
  const FormState = useContext(FormStateContext);
  if (!FormState) {
    throw new Error("Must be in a form");
  }
  return FormState;
};

export const FormStateProvider = FormStateContext.Provider;
