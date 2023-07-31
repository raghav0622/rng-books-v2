import { StyleSheet, Text, View } from "@react-pdf/renderer";
import { Company, FY } from "../api";

// Create styles
const styles = StyleSheet.create({});

// Create Document Component
export const FixedHeader: React.FC<{
  fy: FY;
  company: Company;
}> = ({ fy, company }) => (
  <View
    fixed
    style={{
      display: "flex",
      padding: "8px",
      gap: "8px",
      border: "1px solid #000",
      flexDirection: "row",
      width: "100%",
      flex: "1 0 100%",
    }}
  >
    <Text>{company.name}</Text>
    <Text style={{ flexGrow: 1 }}></Text>
    <Text>{fy.name}</Text>
  </View>
);
