import { tokens } from "@/core/theme/theme";
import { useEffect, useRef } from "react";
import { Box } from "./blocks";

const GAP = 8;

/** The one window that shows the words of every <Tip>, under it or above it. */
export function Tips() {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tip = box.current;
    if (!tip) return;
    let on: Element | null = null;
    let timer = 0;

    const hide = () => {
      window.clearTimeout(timer);
      on = null;
      tip.hidden = true;
    };
    const show = (target: Element) => {
      if (!target.isConnected) return;
      tip.textContent = target.getAttribute("data-tip");
      tip.hidden = false;
      const at = target.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = tip;
      const left = Math.min(at.left + (at.width - width) / 2, window.innerWidth - width - GAP);
      const fits = at.bottom + GAP + height < window.innerHeight;
      tip.style.left = Math.max(GAP, left) + "px";
      tip.style.top = (fits ? at.bottom + GAP : at.top - GAP - height) + "px";
    };
    const showIn = (target: Element | null, wait: number) => {
      if (target === on) return;
      hide();
      on = target;
      if (target) timer = window.setTimeout(show, wait, target);
    };
    const tipOf = ({ target }: Event) => (target instanceof Element ? target.closest("[data-tip]") : null);

    const over = (event: PointerEvent) => event.pointerType === "mouse" && showIn(tipOf(event), 300);
    const out = (event: PointerEvent) => event.relatedTarget === null && event.pointerType === "mouse" && hide();
    // On a phone: keep a button pressed to read what it does.
    const down = (event: PointerEvent) => {
      hide();
      if (event.pointerType !== "mouse") showIn(tipOf(event), 600);
    };
    const up = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      if (tip.hidden) hide();
      else timer = window.setTimeout(hide, 1500);
    };
    const focus = (event: FocusEvent) => (event.target as Element).matches(":focus-visible") && showIn(tipOf(event), 0);

    const stop = new AbortController();
    const options = { signal: stop.signal, capture: true, passive: true };
    document.addEventListener("pointerover", over, options);
    document.addEventListener("pointerout", out, options);
    document.addEventListener("pointerdown", down, options);
    document.addEventListener("pointerup", up, options);
    document.addEventListener("pointercancel", hide, options);
    document.addEventListener("focusin", focus, options);
    for (const end of ["focusout", "keydown", "scroll"]) document.addEventListener(end, hide, options);
    return () => {
      hide();
      stop.abort();
    };
  }, []);

  return (
    <Box
      ref={box}
      role="tooltip"
      hidden
      sx={{
        position: "fixed",
        zIndex: "tooltip",
        maxWidth: 300,
        px: 1.25,
        py: 0.75,
        borderRadius: 2,
        bgcolor: tokens.umberDeep,
        color: "#fff",
        fontSize: 12,
        lineHeight: 1.4,
        fontWeight: 500,
        overflowWrap: "anywhere",
        pointerEvents: "none",
        animation: "rng-tip .12s ease-out",
        "@keyframes rng-tip": { from: { opacity: 0 } },
      }}
    />
  );
}
