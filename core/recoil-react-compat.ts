import React from "react";
import { RecoilEnv } from "recoil";

// Next/Webpack HMR re-evaluates atom modules; Recoil treats that as a fatal
// duplicate key. Disable the check (standard Next + Recoil setup).
RecoilEnv.RECOIL_DUPLICATE_ATOM_KEY_CHECKING_ENABLED = false;

// Next.js 15 serves its own React build. Recoil 0.7 still reads the React 18
// internals field, which that build no longer exposes.
const react = React as typeof React & {
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED?: {
    ReactCurrentDispatcher: { current: object | null };
    ReactCurrentOwner: { currentDispatcher?: object | null };
  };
  __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE?: {
    H: object | null;
  };
};

if (!react.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED) {
  const clientInternals =
    react.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;

  if (clientInternals) {
    const dispatcher = {
      get current() {
        return clientInternals.H;
      },
      set current(value: object | null) {
        clientInternals.H = value;
      },
    };

    react.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED = {
      ReactCurrentDispatcher: dispatcher,
      ReactCurrentOwner: {
        get currentDispatcher() {
          return clientInternals.H;
        },
      },
    };
  }
}
