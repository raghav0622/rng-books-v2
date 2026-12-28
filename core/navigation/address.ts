import { useSyncExternalStore } from "react";
import { openFresh } from "./freshVersion";
import { isAppPath } from "./place";
import { startProgress } from "./progress";

/**
 * Moving between pages. Every page is drawn here in the browser from data it
 * already has, so nothing is asked of the server: the address changes, and
 * AppPages shows the page it means.
 */
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((run) => run());

/** How far down each page in the history was scrolled, by the mark it carries. */
const scrolled = new Map<string, number>();
const markOf = (state: unknown) => (state as { rngPage?: string } | null)?.rngPage ?? "first";
const newMark = () => Math.random().toString(36).slice(2);
let mark = typeof window === "undefined" ? "first" : markOf(window.history.state);

function onBackOrForward() {
  scrolled.set(mark, window.scrollY);
  mark = markOf(window.history.state);
  tell();
}

export function watchAddress(run: () => void) {
  if (!watchers.size) window.addEventListener("popstate", onBackOrForward);
  watchers.add(run);
  return () => {
    watchers.delete(run);
    if (!watchers.size) window.removeEventListener("popstate", onBackOrForward);
  };
}

export const currentAddress = () => window.location.pathname + window.location.search;

/** Where the page now open was left, or the top. */
export const scrollPlace = () => scrolled.get(mark) ?? 0;

/** Opens an address: a page of this app at once, anything else as the browser does. */
export function go(href: string, { replace = false }: { replace?: boolean } = {}) {
  const to = new URL(href, window.location.href);
  if (to.origin !== window.location.origin || !isAppPath(to.pathname)) return window.location.assign(href);
  const next = to.pathname + to.search;
  if (next === currentAddress()) return void window.scrollTo?.({ top: 0 });
  startProgress(href);
  if (openFresh(href)) return;
  if (replace) {
    if (to.pathname !== window.location.pathname) scrolled.delete(mark);
    window.history.replaceState({ rngPage: mark }, "", next + to.hash);
  } else {
    scrolled.set(mark, window.scrollY);
    mark = newMark();
    window.history.pushState({ rngPage: mark }, "", next + to.hash);
  }
  tell();
}

/** To the page before this one, or to `href` when the app was opened here. */
export function goBack(href: string) {
  if (markOf(window.history.state) === "first") go(href);
  else window.history.go(-1);
}

const nowhere = () => "/";
/** The address with what follows "?": changes the moment a link is pressed. */
export const useAddress = () => useSyncExternalStore(watchAddress, currentAddress, nowhere);
export const usePathname = () => useSyncExternalStore(watchAddress, () => window.location.pathname, nowhere);
/** What the address asks for with `?name=`. */
export const useAsked = (name: string) =>
  useSyncExternalStore(watchAddress, () => new URLSearchParams(window.location.search).get(name), () => null);
