import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { FY } from "../api";

// Create styles
const styles = StyleSheet.create({
  page: {
    flexDirection: "row",
    backgroundColor: "#E4E4E4",
  },
  section: {
    margin: 10,
    padding: 10,
    flexGrow: 1,
    height: 2000,
  },
});

// Create Document Component
export const BalanceSheetReportDocument: React.FC<{ fy: FY }> = ({ fy }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <View fixed>
        <Text style={{ color: "blue" }}>header</Text>
      </View>
      <View style={styles.section}>
        <Text>Section #1</Text>
      </View>
      <View style={styles.section}>
        <Text>Section #2</Text>
      </View>
      <View fixed>
        <Text>header</Text>
      </View>
    </Page>
  </Document>
);
