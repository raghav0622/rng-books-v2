import React, { ReactNode } from "react";

export type HeaderTitle = { title: ReactNode; eyebrow?: ReactNode; subtitle?: ReactNode } | null;

/** Lets a page put its title into the top bar (desktop). */
export const HeaderTitleContext = React.createContext<((title: HeaderTitle) => void) | null>(null);
