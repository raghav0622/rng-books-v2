import "@/core/recoil-react-compat";
import { cleanEmpty } from "@/schema-utils";
import {
  RecoilState,
  SerializableParam,
  useRecoilCallback,
  useRecoilValue,
} from "recoil";
import { useStateOperation } from "../state";

export function useAtomFamilyStateAPI<T, P extends SerializableParam>(
  atomFamily: (param: P) => RecoilState<T>
) {
  const execute = useStateOperation();

  const setAtom = useRecoilCallback(({ set }) => (id: P, data: T) => {
    set(atomFamily(id), cleanEmpty(data as Record<string, any>) as T);
    execute();
  });

  const getAtom = useRecoilCallback(({ snapshot }) => (id: P) => {
    return snapshot.getLoadable(atomFamily(id)).contents as T;
  });

  const depopulateAtom = useRecoilCallback(({ reset }) => (id: P) => {
    reset(atomFamily(id));
    execute();
  });

  const populateAtom = (id: P, payload: T) => setAtom(id, payload);

  const updateAtom = (id: P, payload: (previous: T) => Partial<T>) => {
    const prev = getAtom(id);

    const update = payload(prev);

    setAtom(id, {
      ...prev,
      ...update,
    });
  };

  return {
    setAtom,
    getAtom,
    depopulateAtom,
    populateAtom,
    updateAtom,
  };
}

export const useIdsStateAPI = (atom: RecoilState<string[]>) => {
  const execute = useStateOperation();

  const set = useRecoilCallback(
    ({ set }) =>
      (data: ((currVal: string[]) => string[]) | string[]) => {
        set(atom, data);
        execute();
      }
  );

  const idsValue = useRecoilValue(atom);

  const depopulateIds = useRecoilCallback(({ reset }) => () => {
    reset(atom);
    execute();
  });

  const populateIds = (data: string[]) => {
    set(data);
  };

  const addID = (id: string) => {
    set((ids) => {
      return [...ids, id];
    });
  };

  const removeID = (id: string) => {
    set((ids) => {
      const payload = [...ids];
      const index = payload.indexOf(id);

      if (index < 0) {
        return payload;
      }

      payload.splice(index, 1);

      return payload;
    });
  };

  return {
    addID,
    removeID,
    idsValue,
    populateIds,
    depopulateIds,
  };
};

export function useAtomStateAPI<T>(atom: RecoilState<T>) {
  const execute = useStateOperation();

  const depopulateAtom = useRecoilCallback(({ reset }) => () => {
    reset(atom);
    execute();
  });

  const setAtom = useRecoilCallback(
    ({ set }) =>
      (data: ((currVal: T) => T) | T) => {
        set(atom, data);
        execute();
      }
  );

  const value = useRecoilValue(atom);

  const resetAtom = useRecoilCallback(({ reset }) => () => {
    reset(atom);
    execute();
  });

  const populateAtom = (payload: T) => setAtom(payload);

  const updateAtom = (payload: (previous: T) => Partial<T>) => {
    setAtom((prev) => ({
      ...prev,
      ...payload(prev),
    }));
  };

  return {
    setAtom,
    value,
    resetAtom,
    populateAtom,
    updateAtom,
    depopulateAtom,
  };
}
