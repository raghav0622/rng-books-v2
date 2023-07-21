"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSigninCheck } from "reactfire";

export type AuthorizationProps = {
  redirectAuthenticatedTo?: string;
  redirectUnAuthenticatedTo?: string;
};

export const useAuthorization = ({
  redirectAuthenticatedTo,
  redirectUnAuthenticatedTo,
}: AuthorizationProps) => {
  const {
    data: { signedIn },
  } = useSigninCheck({
    suspense: true,
  });
  const router = useRouter();

  useEffect(() => {
    if (signedIn) {
      if (redirectAuthenticatedTo) {
        router.push(redirectAuthenticatedTo);
      }
    } else {
      if (redirectUnAuthenticatedTo) {
        router.push(redirectUnAuthenticatedTo);
      }
    }
  }, [signedIn, redirectAuthenticatedTo, redirectUnAuthenticatedTo]);
};
