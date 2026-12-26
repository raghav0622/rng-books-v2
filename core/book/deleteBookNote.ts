/** Said before a book is deleted: its entries go too, from both of their books. */
export const deleteBookNote = (count: number) =>
  count
    ? `${count === 1 ? "Its entry is" : `Its ${count.toLocaleString("en-IN")} entries are`} deleted too, also from the other books.`
    : "It has no entries.";
