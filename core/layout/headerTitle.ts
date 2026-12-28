import React, { ReactNode } from "react";
import type { Colour } from "../group/colours";

export type HeaderTitle = {
  title: ReactNode;
  /** A few words on the page, beside its title. */
  subtitle?: ReactNode;
  /** Of a book's page: the top bar takes the colour of its group. */
  colour?: Colour;
  /** Where the arrow before the title leads. */
  back?: string;
  /** Phones: what can be done with this book, in place of what is the same on every page. */
  menu?: ReactNode;
} | null;

/** Lets a page put its title into the top bar. */
export const HeaderTitleContext = React.createContext<((title: HeaderTitle) => void) | null>(null);
