"use client";

import React, {
  Dispatch,
  PropsWithChildren,
  SetStateAction,
  useContext,
  useState,
} from "react";

export const LayoutContext = React.createContext<
  | {
      sidebar: boolean;
      setSidebar: Dispatch<SetStateAction<boolean>>;
    }
  | undefined
>(undefined);

export const useLayoutCtx = () => {
  const data = useContext(LayoutContext);

  if (!data) {
    throw new Error("layout data not defined");
  }

  return data;
};

export const LayoutProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const [side, setSide] = useState<boolean>(false);

  return (
    <LayoutContext.Provider
      value={{
        setSidebar: setSide,
        sidebar: side,
      }}
    >
      {children}
    </LayoutContext.Provider>
  );
};
