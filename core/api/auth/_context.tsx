"use client";

import { User } from "@/core/schema";
import React, { useContext } from "react";

export const UserContext = React.createContext<User | undefined>(undefined);

export const useCurrentUserStrict = () => {
  const user = useContext(UserContext);

  if (!user) {
    throw new Error("user not defined");
  }

  return user;
};

export const useCurrentUser = () => {
  const user = useContext(UserContext);

  return user;
};

export const UserProvider = UserContext.Provider;
