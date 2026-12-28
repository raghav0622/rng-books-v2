"use client";

import { AnchorHTMLAttributes, forwardRef, MouseEvent } from "react";
import { go } from "./address";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; replace?: boolean };

/** A link of this app: the page changes here, without the server. New tab, new window and download stay the browser's. */
const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, replace, onClick, ...props }, ref) {
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if ((props.target && props.target !== "_self") || props.download !== undefined) return;
    event.preventDefault();
    go(href, { replace });
  };
  return <a ref={ref} href={href} {...props} onClick={open} />;
});

export default Link;
