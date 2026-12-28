"use client";

import { windowFile } from "@/core/navigation/ownFile";
import * as React from "react";
import { useState } from "react";
import { z } from "zod";
import type { FormInPlaceProps } from "./FormInPlace";
import { RNGFormProps } from "./types";

const FormInPlace = windowFile<FormInPlaceProps<any>>(() => import("./FormInPlace").then((file) => file.default));

/** For a page that shows a form at once. */
export const fetchForm = FormInPlace.fetch;

export type RNGUseModalForm = {
  open: () => void;
  content: React.ReactNode;
};

/** A form in a window is made when the window first opens: a page has several that are never used. */
export function useRNGForm<Schema extends z.ZodTypeAny>({
  children,
  ...props
}: RNGFormProps<Schema>): RNGUseModalForm {
  const [modalOpen, setModalOpen] = useState(false);
  const [made, setMade] = useState(!props.modal);
  const open = () => {
    setMade(true);
    setModalOpen(true);
  };

  return {
    open,
    content: (
      <>
        {children !== undefined && children(open)}
        {made ? <FormInPlace {...props} modalOpen={modalOpen} onClosed={() => setModalOpen(false)} /> : null}
      </>
    ),
  };
}

export default useRNGForm;
