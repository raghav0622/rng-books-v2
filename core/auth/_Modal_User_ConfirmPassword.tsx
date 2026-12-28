"use client";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { string } from "@/schema-utils";
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { useRouter } from "@/core/navigation/useRouter";
import { useAuth } from "@/core/firebase";
import { z } from "zod";
import { useCurrentUserStrict } from "./_context";

/** Deleting a book, group, year or company asks for the password first. */
export const ConfirmPasswordModal: React.FC<{
  onSuccess: () => Promise<void> | void;
  children: (open: () => void) => React.ReactNode;
  push?: string;
  title: string;
  /** What else goes with it, or what stays. */
  note?: string;
}> = ({ onSuccess, children, push, title, note }) => {
  const user = useCurrentUserStrict();
  const { currentUser } = useAuth();
  const router = useRouter();
  const formProps = useCreateRNGForm(z.object({ password: string }), {
    name: "confirm-password-modal",
    modal: true,
    meta: { formTitle: title, formDescription: note },
    initialValues: {
      password: undefined,
    },
    onSubmit: async ({ password }) => {
      const credential = EmailAuthProvider.credential(user.email, password);

      if (currentUser) {
        await reauthenticateWithCredential(currentUser, credential);
        await onSuccess();
        if (push) {
          router.push(push);
        }
      }
    },
    uiSchema: [
      {
        name: "password",
        type: "password",
        label: "Your password",
        autoComplete: "current-password",
        autoFocus: true,
      },
    ],
    ui: { submitText: "Delete", submitButtonProps: { color: "error" } },
  });

  const { content, open } = useRNGForm(formProps);

  return (
    <>
      {children(open)}
      {content}
    </>
  );
};
