"use client";

import { useForkRef } from "@mui/material";
import type { TransitionProps } from "@mui/material/transitions";
import getReactElementRef from "@mui/utils/getReactElementRef";
import * as React from "react";
import { AskToClose } from "./AskToClose";
import { backPresses } from "./backPress";
import { Pull, scrollsFirst } from "./pull";

/**
 * Every window is a drawer (the theme gives it that shape): from the lower edge
 * on phones, where menus are drawers too, and from the right side on larger screens.
 */
export const DRAWER = "(max-width: 599.95px)";

/** Milliseconds a window takes to come and to go. The theme moves it, by `data-away`. */
export const WINDOW_TIME = { enter: 320, exit: 220 };

type Watcher = { onclose: (() => void) | null; destroy: () => void };
const back = backPresses();
let listens = false;

/**
 * Phones: the Back button closes the window on top, instead of leaving the page
 * with a half-typed entry. The window gets the Escape key it already knows.
 */
function useBackCloses(open: boolean, node: React.RefObject<HTMLElement>) {
  React.useEffect(() => {
    const Watch = (window as { CloseWatcher?: new () => Watcher }).CloseWatcher;
    if (!open || !Watch || !window.matchMedia("(pointer: coarse)").matches) return;
    if (!listens) window.addEventListener("keydown", back.keyDown, true);
    listens = true;
    let watcher: Watcher | null = null;
    const watch = () => {
      watcher = new Watch();
      watcher.onclose = () => {
        // For the next press, if this window stays open now. Before the Escape: a window that opens on it must come on top.
        watch();
        // Where nobody tapped in between, the browser gives one press to all windows, the top one first.
        if (!back.isBack()) return;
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

/** Boxes for words and sums, but not one that only looks for something. */
const TYPED_IN = "textarea, input:not([type=checkbox], [type=radio], [type=file], [type=range], [enterkeyhint=search])";

/** Tells whether a box of the window holds something else now than when the cursor first came to it. */
function watchTyping(box: HTMLElement) {
  const had = new Map<HTMLInputElement, string>();
  const look = () => {
    const field = document.activeElement as HTMLInputElement | null;
    if (field && box.contains(field) && field.matches(TYPED_IN) && !had.has(field)) had.set(field, field.value);
  };
  look();
  box.addEventListener("focusin", look);
  return {
    typed: () => Array.from(had).some(([field, value]) => field.isConnected && field.value !== value),
    stop: () => box.removeEventListener("focusin", look),
  };
}

/**
 * A drawer goes back to where it came from with the finger, wherever that is put
 * on it: once what it shows stands at its top, a swipe down closes it. A mouse
 * can pull it down too. Letting go counts as a tap beside it; one with something
 * typed in it asks first, unless `data-pull-closes` in it says that it does so
 * itself or that nothing is lost with it.
 */
function usePull(open: boolean, node: React.RefObject<HTMLElement>, ask: () => void) {
  React.useEffect(() => {
    const box = node.current;
    if (!open || !box) return;
    const sheet = sheetOf(box);
    const shade = shadeOf(rootOf(box));
    const typing = watchTyping(box);
    let pull: Pull | null = null;
    let moved = false;
    let size = 1;
    /** From the side it is pulled to the right: for the sums the two ways change places. */
    let aside = false;

    /** From here the theme moves it: out of sight, or back up when the window did not close. */
    const letGo = () =>
      requestAnimationFrame(() => {
        sheet.style.transition = sheet.style.transform = sheet.style.userSelect = "";
        if (!shade) return;
        shade.style.transition = `opacity ${WINDOW_TIME.exit}ms`;
        if (!box.hasAttribute("data-away")) shade.style.opacity = "1";
      });
    const down = (event: TouchEvent | MouseEvent) => {
      if (moved) letGo();
      pull = null;
      moved = false;
      const mouse = !("touches" in event);
      const target = event.target as HTMLElement;
      const { clientX, clientY } = mouse ? event : event.touches[0];
      // Words in a box are marked with the mouse.
      if (mouse ? event.button || target.closest("input, textarea, select, [aria-haspopup=listbox]") : event.touches.length > 1 || target.closest("input[type=range]")) return;
      aside = !window.matchMedia(DRAWER).matches;
      // On larger screens a menu opens out of its button, and in a drawer at the side words are marked too.
      if (!sheet.contains(target) || (aside && (mouse || sheet === box)) || scrollsFirst(target, sheet, aside)) return;
      const place = sheet.getBoundingClientRect();
      size = aside ? place.width : place.height;
      const held = sheet !== box && !sheet.querySelector("[data-pull-closes]") && typing.typed();
      pull = aside ? new Pull(clientY, clientX, event.timeStamp, size, held) : new Pull(clientX, clientY, event.timeStamp, size, held);
      if (!mouse) return;
      window.addEventListener("mousemove", move);
      window.addEventListener("mouseup", up);
    };
    const move = (event: TouchEvent | MouseEvent) => {
      if (!pull) return;
      const { clientX, clientY } = "touches" in event ? event.touches[0] : event;
      const way = aside ? pull.move(clientY, clientX, event.timeStamp) : pull.move(clientX, clientY, event.timeStamp);
      if (way === undefined) return;
      // The page took this finger to scroll with.
      if (way === null || (!moved && !event.cancelable)) {
        pull = null;
        return;
      }
      if (event.cancelable) event.preventDefault();
      if (!moved) {
        moved = true;
        sheet.style.userSelect = "none";
        if ("button" in event) window.getSelection()?.removeAllRanges();
      }
      sheet.style.transition = "none";
      sheet.style.transform = aside ? `translateX(${way}px)` : `translateY(${way}px)`;
      if (shade) {
        shade.style.transition = "none";
        shade.style.opacity = String(1 - (0.8 * way) / size);
      }
    };
    const up = (event: TouchEvent | MouseEvent) => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      if (!pull || !moved) return;
      const { held } = pull;
      const closes = event.type !== "touchcancel" && pull.closes();
      pull = null;
      moved = false;
      const end = () => {
        if (closes) held ? ask() : shade?.click();
        letGo();
      };
      if (event.type !== "mouseup") return end();
      // What the mouse was put down on is not pressed.
      window.addEventListener("click", swallow, true);
      window.setTimeout(() => {
        window.removeEventListener("click", swallow, true);
        end();
      });
    };
    const swallow = (event: Event) => {
      event.stopPropagation();
      event.preventDefault();
    };
    /** A link or a picture would be dragged out of the page. */
    const drag = (event: Event) => pull && event.preventDefault();

    box.addEventListener("touchstart", down, { passive: true });
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", up);
    box.addEventListener("touchcancel", up);
    box.addEventListener("mousedown", down);
    box.addEventListener("dragstart", drag);
    return () => {
      typing.stop();
      box.removeEventListener("touchstart", down);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", up);
      box.removeEventListener("touchcancel", up);
      box.removeEventListener("mousedown", down);
      box.removeEventListener("dragstart", drag);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

    const [asking, setAsking] = React.useState(false);
    useBackCloses(open, node);
    usePull(open, node, () => setAsking(true));

    const box = React.cloneElement(child, {
      ...rest,
      ref: useForkRef(node, getReactElementRef(child), ref),
      "data-away": away ? "" : undefined,
    });
    const stay = () => setAsking(false);
    const close = () => {
      stay();
      if (node.current) shadeOf(rootOf(node.current))?.click();
    };
    return (
      <>
        {box}
        {asking && open ? <AskToClose onClose={close} onStay={stay} /> : null}
      </>
    );
  }),
  // Menus ask for this name before they leave the time to it.
  { muiSupportAuto: true }
);
