"use client";
import React from "react";
import { useConfirmPasswordModal } from "./_c_ConfirmPasswordModal";

export const ConfirmPassword: React.FC<{
  onSuccess: () => Promise<void> | void;
  children: (open: () => void) => React.ReactNode;
}> = ({ onSuccess, children }) => {
  const { open, content } = useConfirmPasswordModal(onSuccess);

  return (
    <>
      {children(open)}
      {content}
    </>
  );
};
