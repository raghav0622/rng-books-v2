"use client";

import { useFYWatch } from "../state";
import type { Group } from "./_schema";
import { type Colour, groupColours } from "./colours";

const known = new WeakMap<Group[], Map<string, Colour>>();

/** The colours of the open year's groups; worked out once for each state of them. */
export function useGroupColours() {
  const { groups } = useFYWatch();
  let colours = known.get(groups);
  if (!colours) known.set(groups, (colours = groupColours(groups)));
  return colours;
}
