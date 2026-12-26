"use client";

import { Fade, FadeProps, Grow, GrowProps, useForkRef } from "@mui/material";
import * as React from "react";

type Watcher = { onclose: (() => void) | null; destroy: () => void };

/**
 * Phones: the Back button closes the window on top, instead of leaving the page
 * with a half-typed entry. The window gets the Escape key it already knows.
 */
function useBackCloses(open: boolean | undefined, node: React.RefObject<HTMLElement>) {
  React.useEffect(() => {
    const Watch = (window as { CloseWatcher?: new () => Watcher }).CloseWatcher;
    if (!open || !Watch || !window.matchMedia("(pointer: coarse)").matches) return;
    let watcher: Watcher | null = null;
    let timer = 0;
    const watch = () => {
      watcher = new Watch();
      watcher.onclose = () => {
        node.current?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        // Still open, because it is saving: wait for the next press.
        timer = window.setTimeout(watch, 0);
      };
    };
    watch();
    return () => {
      window.clearTimeout(timer);
      watcher?.destroy();
    };
  }, [open, node]);
}

/** Every dialog opens with this (see the theme). */
export const DialogTransition = React.forwardRef<HTMLElement, FadeProps>(function DialogTransition(props, ref) {
  const node = React.useRef<HTMLElement>(null);
  useBackCloses(props.in, node);
  return <Fade {...props} ref={useForkRef(ref, node)} />;
});

/** Every menu opens with this (see the theme). */
export const MenuTransition = Object.assign(
  React.forwardRef<HTMLElement, GrowProps>(function MenuTransition(props, ref) {
    const node = React.useRef<HTMLElement>(null);
    useBackCloses(props.in, node);
    return <Grow {...props} ref={useForkRef(ref, node)} />;
  }),
  // Menus ask for this name to work out their own opening time.
  { muiSupportAuto: true }
);
