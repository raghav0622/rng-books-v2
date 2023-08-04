"use client";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler, string } from "@/schema-utils";
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useAuth } from "reactfire";
import { z } from "zod";
import { useCurrentUserStrict } from "../api";

export const ConfirmPasswordModal: React.FC<{
  onSuccess: () => Promise<void> | void;
  children: (open: () => void) => React.ReactNode;
  push?: string;
  description?: string;
}> = ({ onSuccess, children, push, description }) => {
  const user = useCurrentUserStrict();
  const { currentUser } = useAuth();
  const router = useRouter();
  const formProps = useCreateRNGForm(z.object({ password: string }), {
    name: "confirm-password-modal",
    modal: true,
    meta: { formTitle: description || "Confirm Password" },
    initialValues: {
      password: undefined,
    },
    onSubmit: async ({ password }) => {
      if (!!push) {
        router.push(push);
      }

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
