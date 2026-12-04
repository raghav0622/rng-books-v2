import { Text } from "@react-pdf/renderer";
import React from "react";
import { notePdfIndexPage } from "./pdfIndex";

/** Destination title that also records its page for the index TOC. */
export function PdfDestTitle({
  id,
  title,
  style,
}: {
  id?: string;
  title: string;
  style?: Record<string, unknown>;
}) {
  if (!id) {
    return <Text style={style as never}>{title}</Text>;
  }

  return (
    <Text
      id={id}
      style={style as never}
      render={({ pageNumber }) => {
        notePdfIndexPage(id, pageNumber);
        return title;
      }}
    />
  );
}
