/** Filled on react-pdf's first layout pass; TOC reads on the second. */
export const pdfIndexPages = new Map<string, number>();

export function resetPdfIndexPages() {
  pdfIndexPages.clear();
}

export function notePdfIndexPage(id: string, pageNumber: number) {
  if (!id) {
    return;
  }
  pdfIndexPages.set(id, pageNumber);
}

export function pdfIndexPageLabel(id: string): string {
  const page = pdfIndexPages.get(id);
  return page ? String(page) : "—";
}
