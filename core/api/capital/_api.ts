"use client";

import { useDbFyDataAPI, useExecuteOperation } from "../state";

export const useCapitalAPI = () => {
  const { setDbFy: setInitialFy } = useDbFyDataAPI();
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
