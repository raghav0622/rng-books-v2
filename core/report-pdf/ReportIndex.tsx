import { Company } from "../company/_schema";
import { FY } from "../fy/_schema";
import { Link, Text, View } from "@react-pdf/renderer";
import { sortBy } from "lodash";
import React from "react";
import { pdfIndexPageLabel } from "./pdfIndex";

type IndexEntry = {
  id: string;
  label: string;
  note?: string;
};

const IndexRow: React.FC<IndexEntry> = ({ id, label, note }) => {
  const href = `#${id}`;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        paddingVertical: 3,
        gap: 4,
      }}
      wrap={false}
    >
      <Text style={{ color: "#1f3a5f", maxWidth: "62%" }}>
        <Link src={href} style={{ color: "#1f3a5f", textDecoration: "none" }}>
          {label}
        </Link>
        {note ? (
          <Text style={{ color: "#6b7280" }}>
            {"  "}
            {note}
          </Text>
        ) : null}
      </Text>
      <View
        style={{
          flexGrow: 1,
          borderBottomWidth: 1,
          borderBottomStyle: "dotted",
          borderBottomColor: "#c5ccd6",
          marginBottom: 2,
          minWidth: 12,
        }}
      />
      <Link src={href} style={{ textDecoration: "none" }}>
        <Text
          style={{
            width: 22,
            textAlign: "right",
            color: "#1f3a5f",
            fontWeight: "bold",
          }}
          render={() => pdfIndexPageLabel(id)}
        />
      </Link>
    </View>
  );
};

const IndexSection: React.FC<{
  title: string;
  entries: IndexEntry[];
}> = ({ title, entries }) => {
  if (entries.length === 0) {
    return null;
  }

  return (
    <View style={{ gap: 2, marginTop: 6 }}>
      <Text
        style={{
          fontSize: 8,
          fontWeight: "bold",
          color: "#5e6872",
          textTransform: "uppercase",
          letterSpacing: 0.6,
          marginBottom: 2,
        }}
      >
        {title}
      </Text>
      {entries.map((entry) => (
        <IndexRow key={entry.id} {...entry} />
      ))}
    </View>
  );
};

export const ReportIndex: React.FC<{ fy: FY & { company: Company } }> = ({
  fy,
}) => {
  const ledgers = sortBy(fy.ledgers, ["group", "name"]);
  const accounts = sortBy(fy.accounts, ["group", "name"]);

  return (
    <View
      style={{
        width: "100%",
        borderWidth: 1,
        borderColor: "#1f3a5f",
        borderRadius: 2,
        padding: 12,
        gap: 4,
        backgroundColor: "#f8fafc",
      }}
    >
      <Text
        id="report-index"
        style={{ fontSize: 13, fontWeight: "bold", color: "#1f3a5f" }}
      >
        Contents
      </Text>
      <Text style={{ color: "#5e6872", marginBottom: 2 }}>
        Click a title or page number to jump to that section.
      </Text>

      <IndexSection
        title="Statements"
        entries={[
          { id: "capital-account", label: "Capital A/c" },
          { id: "balance-sheet", label: "Balance Sheet" },
        ]}
      />
      <IndexSection
        title="Summaries"
        entries={[
          { id: "summary-capital", label: "Capital A/c summary" },
          { id: "summary-balance-sheet", label: "Balance Sheet summary" },
        ]}
      />
      <IndexSection
        title="Ledgers"
        entries={ledgers.map((book) => ({
          id: `book-${book.id}`,
          label: book.name,
        }))}
      />
      <IndexSection
        title="Accounts"
        entries={accounts.map((book) => ({
          id: `book-${book.id}`,
          label: book.name,
        }))}
      />
    </View>
  );
};
