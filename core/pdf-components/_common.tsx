import { StyleSheet, View } from "@react-pdf/renderer";
import { PropsWithChildren } from "react";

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
  }).format(num)} ${postfix}`;
};
