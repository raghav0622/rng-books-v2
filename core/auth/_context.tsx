"use client";

import React, { useContext } from "react";
import { User } from "./_schema";

export const UserContext = React.createContext<User | undefined>(undefined);

export const useCurrentUserStrict = () => {
  const user = useContext(UserContext);

  if (!user) {
    throw new Error("user not initialized");
  }

  return user;
};

export const useCurrentUser = () => {
  const user = useContext(UserContext);

  return user;
};

export const UserProvider = UserContext.Provider;
