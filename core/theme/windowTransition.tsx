"use client";

import { useForkRef } from "@mui/material";
import type { TransitionProps } from "@mui/material/transitions";
import getReactElementRef from "@mui/utils/getReactElementRef";
import * as React from "react";
import { Pull } from "./pull";

/** Phones: every window and menu is a drawer at the lower edge (the theme gives it that shape). */
export const DRAWER = "(max-width: 599.95px)";

/** Milliseconds a window takes to come and to go. The theme moves it, by `data-away`. */
export const WINDOW_TIME = { enter: 320, exit: 220 };

type Watcher = { onclose: (() => void) | null; destroy: () => void };
/** When Back was last pressed. */
let lastBack = 0;

/**
 * Phones: the Back button closes the window on top, instead of leaving the page
 * with a half-typed entry. The window gets the Escape key it already knows.
 */
function useBackCloses(open: boolean, node: React.RefObject<HTMLElement>) {
  React.useEffect(() => {
    const Watch = (window as { CloseWatcher?: new () => Watcher }).CloseWatcher;
    if (!open || !Watch || !window.matchMedia("(pointer: coarse)").matches) return;
    let watcher: Watcher | null = null;
    const watch = () => {
      watcher = new Watch();
      watcher.onclose = () => {
        // For the next press, if this window stays open now. Before the Escape: a window that opens on it must come on top.
        watch();
        // Where nobody tapped in between, the browser gives one press to all windows, the top one first.
        const now = performance.now();
        if (now - lastBack < 100) return;
        lastBack = now;
        node.current?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      };
    };
    watch();
    return () => watcher?.destroy();
  }, [open, node]);
}

/** The window itself: a menu is one, a dialog stands in a box as large as the screen. */
const sheetOf = (node: HTMLElement) =>
  node.classList.contains("MuiPaper-root") ? node : (node.firstElementChild as HTMLElement);
const rootOf = (node: HTMLElement) => node.closest<HTMLElement>(".MuiModal-root");
const shadeOf = (root: HTMLElement | null) => root?.querySelector<HTMLElement>(":scope > .MuiBackdrop-root");

/** A drawer follows the finger that pulls it down by its upper part. Letting go counts as a tap beside it. */
function usePull(open: boolean, node: React.RefObject<HTMLElement>) {
  React.useEffect(() => {
    const box = node.current;
    if (!open || !box) return;
    const sheet = sheetOf(box);
    const shade = shadeOf(rootOf(box));
    let pull: Pull | null = null;
    let height = 1;

    const down = (event: TouchEvent) => {
      pull = null;
      const target = event.target as HTMLElement;
      const { clientX, clientY } = event.touches[0];
      if (event.touches.length > 1 || !sheet.contains(target) || !window.matchMedia(DRAWER).matches) return;
      if (target.closest("input, textarea, select")) return;
      // A menu is pulled anywhere. In a form that would scroll it, so only by its heading.
      const place = sheet.getBoundingClientRect();
      if (sheet === box ? sheet.scrollTop > 0 : clientY - place.top > 60) return;
      height = place.height;
      pull = new Pull(clientX, clientY, event.timeStamp, height);
    };
    const move = (event: TouchEvent) => {
      if (!pull) return;
      const { clientX, clientY } = event.touches[0];
      const way = pull.move(clientX, clientY, event.timeStamp);
      if (way === null) {
        pull = null;
        return;
      }
      event.preventDefault();
      sheet.style.transition = "none";
      sheet.style.transform = `translateY(${way}px)`;
      if (shade) {
        shade.style.transition = "none";
        shade.style.opacity = String(1 - (0.8 * way) / height);
      }
    };
    const up = (event: TouchEvent) => {
      if (!pull) return;
      if (event.type === "touchend" && pull.closes()) shade?.click();
      pull = null;
      // From here the theme moves it: out of sight, or back up when the window did not close.
      requestAnimationFrame(() => {
        sheet.style.transition = sheet.style.transform = "";
        if (shade) {
          shade.style.transition = `opacity ${WINDOW_TIME.exit}ms`;
          if (!box.hasAttribute("data-away")) shade.style.opacity = "1";
        }
      });
    };

    box.addEventListener("touchstart", down, { passive: true });
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", up);
    box.addEventListener("touchcancel", up);
    return () => {
      box.removeEventListener("touchstart", down);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", up);
      box.removeEventListener("touchcancel", up);
    };
  }, [open, node]);
}

/**
 * Many windows are taken out of the page at once when they close. Such a one
 * leaves a picture of itself, which goes the way the window would have gone.
 * The page can be used meanwhile.
 */
function leavePicture(node: HTMLElement) {
  const root = rootOf(node);
  if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const picture = root.cloneNode(true) as HTMLElement;
  const copies = picture.getElementsByTagName("*");
  const parts = root.getElementsByTagName("*");
  const scrolled: [number, number][] = [];
  let at = 0;
  for (let index = 0; index < parts.length; index++) {
    if (parts[index] === node) at = index;
    if (parts[index].scrollTop) scrolled.push([index, parts[index].scrollTop]);
  }
  queueMicrotask(() => {
    if (root.isConnected) return;
    picture.inert = true;
    picture.setAttribute("aria-hidden", "true");
    // Whoever looks for an open window must not find this.
    picture.querySelectorAll("[role]").forEach((part) => part.removeAttribute("role"));
    picture.style.pointerEvents = "none";
    document.body.append(picture);
    for (const [index, top] of scrolled) copies[index].scrollTop = top;
    const box = copies[at] as HTMLElement;
    const sheet = sheetOf(box);
    const shade = shadeOf(picture);
    void picture.offsetHeight; // seen in its place first, so that it moves from there
    box.setAttribute("data-away", "");
    sheet.style.transition = sheet.style.transform = "";
    if (shade) {
      shade.style.transition = `opacity ${WINDOW_TIME.exit}ms`;
      shade.style.opacity = "0";
    }
    window.setTimeout(() => picture.remove(), WINDOW_TIME.exit);
  });
}

/**
 * Every window and menu comes and goes with this (see the theme). It only says
 * when: `data-away` stands on it while it is out of sight or on its way there.
 */
export const WindowTransition = Object.assign(
  React.forwardRef<HTMLElement, TransitionProps & { children?: React.ReactElement<any, any> }>(function WindowTransition(
    { in: open = false, children, appear, timeout, easing, addEndListener, onEnter, onEntering, onEntered, onExit, onExiting, onExited, ...rest },
    ref
  ) {
    const node = React.useRef<HTMLElement>(null);
    const [away, setAway] = React.useState(true);
    const isOpen = React.useRef(false);
    const child = children as React.ReactElement;
    const calls = React.useRef({ onEnter, onEntering, onEntered, onExit, onExited });
    calls.current = { onEnter, onEntering, onEntered, onExit, onExited };

    React.useLayoutEffect(() => {
      const box = node.current;
      if (!box || (!open && !isOpen.current)) return;
      isOpen.current = open;
      let timer: number;
      if (open) {
        calls.current.onEnter?.(box, true);
        calls.current.onEntering?.(box, true);
        void box.offsetHeight; // seen out of sight first, so that it moves from there
        // With a mouse the cursor is in the first box at once. On a phone the keyboard waits until the drawer is up.
        const wait = window.matchMedia("(pointer: fine)").matches ? 0 : WINDOW_TIME.enter;
        timer = window.setTimeout(() => calls.current.onEntered?.(box, true), wait);
      } else {
        calls.current.onExit?.(box);
        timer = window.setTimeout(() => calls.current.onExited?.(box), WINDOW_TIME.exit);
      }
      setAway(!open);
      return () => window.clearTimeout(timer);
    }, [open]);

    React.useLayoutEffect(() => {
      const box = node.current;
      return () => {
        if (box && isOpen.current) leavePicture(box);
      };
    }, []);

    useBackCloses(open, node);
    usePull(open, node);

    return React.cloneElement(child, {
      ...rest,
      ref: useForkRef(node, getReactElementRef(child), ref),
      "data-away": away ? "" : undefined,
    });
  }),
  // Menus ask for this name before they leave the time to it.
  { muiSupportAuto: true }
);
