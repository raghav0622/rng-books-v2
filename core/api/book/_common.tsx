import { StyleSheet, View } from "@react-pdf/renderer";
import { PropsWithChildren } from "react";

import ReactPDF from "@react-pdf/renderer";
import React from "react";

export const PDFStackView: React.FC<
  PropsWithChildren<
    {
      g?: number;
      p?: number;
      direction?: "row" | "column";
      flexWrap?: boolean;
    } & ReactPDF.ViewProps
  >
> = ({ children, direction = "row", g, p, flexWrap, style, ...rest }) => {
  return (
    <View
      style={{
        ...style,
        display: "flex",
        gap: g !== undefined ? g : 0,
        padding: p !== undefined ? p : 0,
        flexWrap: flexWrap ? "wrap" : undefined,
        flexDirection: direction,
      }}
      {...rest}
    >
      {children}
    </View>
  );
};

// Create styles
const styles = StyleSheet.create({});

// Create Document Component
export const PDFGrid: React.FC<PropsWithChildren> = ({ children }) => (
  <View
    style={{
      display: "flex",
      padding: 16,
      gap: 8,
      border: "1px solid #000",
      flexDirection: "row",
    }}
  >
    {children}
  </View>
);

export const PDFCard: React.FC<PropsWithChildren> = ({ children }) => (
  <View
    style={{
      display: "flex",
      padding: 16,
      gap: 8,
      border: "1px solid #000",
      flexDirection: "row",
    }}
  >
    {children}
  </View>
);

export const currency = (num: number, withPostfix?: boolean) => {
  const postfix = withPostfix ? (num < 0 ? "DR" : "CR") : "";

  return `${new Intl.NumberFormat("en-in", {
    style: "decimal",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    signDisplay: "never",
  })
    .format(num)
    .toString()} ${postfix}`;
};
