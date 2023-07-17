"use client";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler, string } from "@/schema-utils";
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { useAuth } from "reactfire";
import { z } from "zod";
import { useCurrentUserStrict } from "../_context";

export const ConfirmPasswordModal: React.FC<{
  onSuccess: () => Promise<void> | void;
  children: (open: () => void) => React.ReactNode;
}> = ({ onSuccess, children }) => {
  const user = useCurrentUserStrict();
  const { currentUser } = useAuth();

  const formProps = useCreateRNGForm(z.object({ password: string }), {
    name: "confirm-password-modal",
    modal: true,
    meta: { formTitle: "Confirm User Password" },
    initialValues: {
      password: undefined,
    },
    onSubmit: async ({ password }) => {
      return await APIFormErrorHandler(async () => {
        const credential = EmailAuthProvider.credential(user.email, password);

        if (currentUser) {
          await reauthenticateWithCredential(currentUser, credential);
          await onSuccess();
        }

        return {
          errors: false,
        };
      });
    },
    uiSchema: [
      {
        name: "password",
        type: "password",
        label: "Please Confirm your password",
        autoFocus: true,
      },
    ],
    ui: { submitText: "Confirm" },
  });

  const { content, open } = useRNGForm(formProps);

  return (
    <>
      {children(open)}
      {content}
    </>
  );
};
