"use client";

import MuiDialog, { DialogProps } from "@mui/material/Dialog";
import MuiMenu, { MenuProps } from "@mui/material/Menu";
import { useRef } from "react";

/** A page has several windows that are never used: nothing is made of one before it first opens. */
function useOpened(open: boolean) {
  const opened = useRef(open);
  if (open) opened.current = true;
  return opened.current;
}

export const Dialog = (props: DialogProps) => (useOpened(props.open) ? <MuiDialog {...props} /> : null);

export const Menu = (props: MenuProps) => (useOpened(props.open) ? <MuiMenu {...props} /> : null);
