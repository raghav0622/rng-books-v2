import { logicalRender } from "@/schema-utils";
import { Text, View } from "@react-pdf/renderer";
import React from "react";
import { WatchBookOrGroup } from "../api";

import { StyleSheet } from "@react-pdf/renderer";
import { currency } from "./_common";

// Create styles
const styles = StyleSheet.create({
  entry: {
    display: "flex",
    flexDirection: "row",
  },
  bookentryTitle: {
    flexGrow: 1,
    fontWeight: 900,
  },
  bookentryValue: { textAlign: "right" },
});

export type ViewTransaction = {
  name: string;
  balance: number;
  bold?: boolean;
};

export const CreateViewTransactions = (
  watch: WatchBookOrGroup[]
): ViewTransaction[] => {
  return watch.map((w) => {
    return {
      name: w.name,
      balance: w.balance,
    };
  });
};

const BookEntry: React.FC<{ book: WatchBookOrGroup }> = ({ book }) => {
  return (
    <View style={styles.entry}>
      <Text style={styles.bookentryTitle}>{book.name}</Text>
      <Text style={styles.bookentryValue}>{currency(book.balance)}</Text>
    </View>
  );
};

const SimpleEntry: React.FC<{ transaction: ViewTransaction }> = ({
  transaction,
}) => {
  return (
    <View style={styles.entry}>
      <Text style={styles.bookentryTitle}>{transaction.name}</Text>
      <Text style={styles.bookentryValue}>{currency(transaction.balance)}</Text>
    </View>
  );
};

const TitleOrDescription: React.FC<{
  title?: string;
  description?: string;
}> = ({ title, description }) => {
  return (
    <>
      {logicalRender(
        !!title,
        <Text
          style={{
            textAlign: "center",
          }}
        >
          {title}
        </Text>
      )}
      {logicalRender(
        !!description,
        <Text
          style={{
            textAlign: "center",
          }}
        >
          {description}
        </Text>
      )}
    </>
  );
};

export const PDFSoloReportingTable: React.FC<{
  id: string;
  watch: WatchBookOrGroup[];
  additionalTransactions?: ViewTransaction[];
  lastTransaction?: ViewTransaction;
  renderGrowth: boolean;
  title?: string;
  description?: string;
  card?: boolean;
}> = ({
  id,
  additionalTransactions,
  watch,
  lastTransaction,
  renderGrowth,
  title,
  description,
  card,
}) => {
  const openbalance = lastTransaction?.balance || 0;
  const addTransactions = additionalTransactions || [];
  const transactions: Array<ViewTransaction | WatchBookOrGroup> = [
    ...addTransactions,
    ...watch,
  ];
  const total = transactions.reduce(
    (prev, elem) => elem.balance + prev,
    openbalance
  );

  return (
    <View
      style={{
        flex: "0 0 48.4%",
        display: "flex",
        flexDirection: "column",
        border: card ? "1px solid #000" : 0,
        gap: "12px",
        padding: card ? "16px" : "0px",
      }}
      wrap={false}
    >
      <TitleOrDescription title={title} />
      <TitleOrDescription description={description} />
      {addTransactions.map((row) => (
        <SimpleEntry transaction={row} key={id + row.name} />
      ))}
      {watch.map((watch) => {
        return <BookEntry key={id + watch.id} book={watch} />;
      })}
      {logicalRender(renderGrowth && !!!card, <View style={{ flexGrow: 1 }} />)}
      {logicalRender(
        !!card,
        <View style={{ flexGrow: 1, marginVertical: -4 }} />
      )}

      {logicalRender(
        !!lastTransaction,
        <SimpleEntry
          key={id + "last-transaction"}
          //@ts-ignore
          transaction={lastTransaction}
        />
      )}

      <SimpleEntry
        transaction={{
          name: "Total",
          balance: total,
        }}
      />
    </View>
  );
};
