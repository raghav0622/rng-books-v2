"use client";

import { useExecuteOperation, useInitialFYState } from "../state";

export const useCapitalAPI = () => {
  const { setInitialFy } = useInitialFYState();
  const execute = useExecuteOperation();
  const updateCapitalBackForwawrd = (backForward: number) => {
    setInitialFy((val) => ({
      ...val,
      capital: {
        ...val.capital,
        backForward,
      },
    }));
    execute();
  };

  return { updateCapitalBackForwawrd };
};
