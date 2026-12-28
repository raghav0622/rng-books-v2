"use client";

import { ComponentType, lazy, Suspense, useState } from "react";

type Load<P> = () => Promise<{ default: ComponentType<P> }>;

export const fetchAll = (files: { fetch: () => Promise<unknown> }[]) =>
  files.forEach((file) => void file.fetch().catch(() => undefined));

/** A part of the app in a file of its own. Once that is here the part opens without a pause. */
export function ownFile<P extends object>(load: Load<P>) {
  let ready: ComponentType<P> | null = null;
  const fetch = () => load().then((file) => ((ready = file.default), file));
  const Later = lazy(fetch);
  return Object.assign(
    function OwnFile(props: P) {
      // Chosen once: a page must not start over when its file comes in twice.
      const [Part] = useState(() => (ready ?? Later) as ComponentType<P>);
      return <Part {...props} />;
    },
    { fetch }
  );
}

const windows: { fetch: () => Promise<unknown> }[] = [];

/** The same for a window: its file comes right behind the first screen, before anyone opens it. */
export function windowFile<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Part = ownFile<P>(() => load().then((part) => ({ default: part })));
  windows.push(Part);
  return Object.assign(
    function WindowFile(props: P) {
      return (
        <Suspense fallback={null}>
          <Part {...props} />
        </Suspense>
      );
    },
    { fetch: Part.fetch }
  );
}

export const fetchWindows = () => fetchAll(windows);
