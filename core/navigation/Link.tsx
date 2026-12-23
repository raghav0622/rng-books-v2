"use client";

import NextLink from "next/link";
import { ComponentProps, forwardRef, useState } from "react";
import { openFresh } from "./freshVersion";
import { startProgress } from "./progress";

/**
 * next/link that gets the page ready as soon as it is pointed at or touched,
 * and starts the page loader when it is pressed (not for a preview click, new
 * tab or download). Lists have hundreds of links, so none is fetched before that.
 */
const Link = forwardRef<HTMLAnchorElement, ComponentProps<typeof NextLink>>(function Link(
  { onNavigate, onPointerEnter, onFocus, prefetch, ...props },
  ref
) {
  const [near, setNear] = useState(false);
  return (
    <NextLink
      ref={ref}
      {...props}
      prefetch={prefetch || near}
      onPointerEnter={(event) => {
        setNear(true);
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        setNear(true);
        onFocus?.(event);
      }}
      onNavigate={(event) => {
        onNavigate?.(event);
        const to = typeof props.href === "string" ? props.href : props.href.pathname;
        if (!to) return;
        startProgress(to);
        if (openFresh(to)) event.preventDefault();
      }}
    />
  );
});

export default Link;
