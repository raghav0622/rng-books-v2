/** The Statements page as in the report, or every group as a block with its books in small cards. */
export type StatementsLook = "table" | "cards";
export const STATEMENTS_LOOK = "rng-books:statements-look";

export const statementsLook = (kept: string | null): StatementsLook => (kept === "cards" ? "cards" : "table");

/** As it was left on this device. */
export function readStatementsLook(): StatementsLook {
  try {
    return statementsLook(localStorage.getItem(STATEMENTS_LOOK));
  } catch {
    return "table";
  }
}

export function saveStatementsLook(look: StatementsLook) {
  try {
    localStorage.setItem(STATEMENTS_LOOK, look);
  } catch {
    // Not allowed: then it is so until the page is left.
  }
}
