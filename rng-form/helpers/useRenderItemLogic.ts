"use client";

import { useEffect, useState } from "react";
import { useFormContext } from "react-hook-form";
import { z } from "zod";
import { useFormState } from "../FormStateContext";

export function useRenderItemLogic<Schema extends z.ZodTypeAny>(
  name: string,
  renderLogic?: (formValues: z.infer<Schema>) => Promise<boolean> | boolean,
  onChange?: (data: any) => void,
  autoFocus?: boolean
) {
  const { formVisible } = useFormState();
  const {
    getValues,
    formState: { isSubmitSuccessful },
  } = useFormContext<Schema>();
  const [render, setRender] = useState(true);
  const allValues = getValues();
  const { setFocus } = useFormContext();

  useEffect(() => {
    if (formVisible && autoFocus) {
      setFocus(name);
    }
  }, [isSubmitSuccessful, formVisible, autoFocus, name]);

  useEffect(() => {
    if (!render) {
      //@ts-ignore
      onChange(undefined);
    }
  }, [render]);

  useEffect(() => {
    if (renderLogic) {
      void (async function () {
        try {
          const result = await renderLogic(allValues);
          setRender(result);
        } catch (e) {
          console.error(e);
        }
      })();
    }
  }, [renderLogic, allValues]);

  return { render } as const;
}
