import { logicalRender } from "@/schema-utils";
import { StyleSheet, Text, View } from "@react-pdf/renderer";
import React from "react";
import { FY } from "../fy/_schema";
import { Group } from "../group/_schema";
import { Book } from "../voucher/_schema";
import { currencyPDF } from "./Common";
import { PdfDestTitle } from "./PdfDestTitle";

export type WatchBookOrGroup = Book | Group;

const watchToBooks = (
  payload: WatchBookOrGroup[],
  getGroupData: (id: string) => Group
) => {
  const result = [] as WatchBookOrGroup[];

  if (!!!payload) {
    return [];
  }
  payload.forEach((w) => {
    if (w.recordType !== "group") {
      result.push(w);
    } else {
      if (!!w.summarize) {
        result.push(w);
      } else {
        const nested = watchToBooks(
          (w.watch ?? []) as WatchBookOrGroup[],
          getGroupData
        );
        result.push(...nested);
      }
    }
  });
  return result;
};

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

type ViewTransaction = {
  name: string;
  balance: number;
  bold?: boolean;
};

const CreateViewTransactions = (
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
      <Text style={styles.bookentryValue}>{currencyPDF(book.balance)}</Text>
    </View>
  );
};

const SimpleEntry: React.FC<{ transaction: ViewTransaction }> = ({
  transaction,
}) => {
  return (
    <View style={styles.entry}>
      <Text style={styles.bookentryTitle}>{transaction.name}</Text>
      <Text style={styles.bookentryValue}>
        {currencyPDF(transaction.balance)}
      </Text>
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
            fontSize: 12,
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

      {lastTransaction ? (
        <SimpleEntry
          key={id + "last-transaction"}
          transaction={lastTransaction}
        />
      ) : null}

      <SimpleEntry
        transaction={{
          name: "Total",
          balance: total,
        }}
      />
    </View>
  );
};

export const PDFReportingTransactionTable: React.FC<{
  id: string;
  fy: FY;
  watch: (Book | Group)[];
  additionalTransactions?: ViewTransaction[];
  crDescription?: string;
  drDescription?: string;
  crForwardLabel: string;
  drForwardLabel: string;
  title: string;
  forceBoth?: boolean;
  destId?: string;
}> = ({
  id,
  watch: payload,
  additionalTransactions,
  crForwardLabel,
  drForwardLabel,
  title,
  crDescription = "Particulars (CR)",
  fy,
  forceBoth,
  drDescription = "Particulars (DR)",
  destId,
}) => {
  const getGroupData = (id: string) => {
    const group = fy.groups.filter((g) => g.id === id);

    return group[0] as Group;
  };

  const watchPayload: WatchBookOrGroup[] = watchToBooks(payload, getGroupData);

  const additionalCRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance > 0)
    : [];
  const additionalDRTransactions = additionalTransactions
    ? additionalTransactions.filter((w) => w.balance && w.balance < 0)
    : [];

  const creditWatch = watchPayload.filter((w) => w.balance >= 0);

  const debitWatch = watchPayload.filter((w) => w.balance < 0);

  const crTotal =
    creditWatch.reduce((prev, elem) => (elem.balance || 0) + prev, 0) +
    additionalCRTransactions.reduce(
      (prev, elem) => (elem.balance || 0) + prev,
      0
    );

  const drTotal =
    debitWatch.reduce((prev, elem) => (elem.balance || 0) + prev, 0) +
    additionalDRTransactions.reduce(
      (prev, elem) => (elem.balance || 0) + prev,
      0
    );

  const total = crTotal + drTotal;

  const drLastTransaction: ViewTransaction | undefined =
    total > 0
      ? {
          name: crForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const crLastTransaction: ViewTransaction | undefined =
    total < 0
      ? {
          name: drForwardLabel,
          balance: -total,
          bold: true,
        }
      : undefined;

  const lastCrTransLen = crLastTransaction ? 1 : 0;
  const lastDrTransLen = drLastTransaction ? 1 : 0;

  const drtTransCount = debitWatch.length + additionalDRTransactions.length;
  const crTransCount = creditWatch.length + additionalCRTransactions.length;

  const renderBoth = crTransCount !== 0 && drtTransCount !== 0;

  const renderDROnly = drtTransCount !== 0;
  const renderCROnly = crTransCount !== 0;

  if (renderBoth || forceBoth) {
    const crTransCount =
      lastCrTransLen + creditWatch.length + additionalCRTransactions.length;
    const drtTransCount =
      lastDrTransLen + debitWatch.length + additionalDRTransactions.length;

    return (
      <View
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          padding: "16px",
          border: "1px solid #000",
          width: "100%",
        }}
        wrap={false}
      >
        <PdfDestTitle
          id={destId}
          title={title}
          style={{ textAlign: "center", fontSize: 12, fontWeight: "bold" }}
        />
        <View
          style={{
            display: "flex",
            flexDirection: "row",
            gap: "16px",
          }}
        >
          <PDFSoloReportingTable
            id={id + "dr-table"}
            watch={debitWatch}
            renderGrowth={drtTransCount < crTransCount}
            additionalTransactions={additionalDRTransactions}
            lastTransaction={drLastTransaction}
            description={drDescription}
          />
          <PDFSoloReportingTable
            id={id + "cr-table"}
            renderGrowth={drtTransCount > crTransCount}
            watch={creditWatch}
            additionalTransactions={additionalCRTransactions}
            lastTransaction={crLastTransaction}
            description={crDescription}
          />
        </View>
      </View>
    );
  } else
    return (
      <>
        {logicalRender(
          !renderCROnly,
          <PDFSoloReportingTable
            card
            id={id + "dr-table"}
            watch={debitWatch}
            renderGrowth={true}
            additionalTransactions={additionalDRTransactions}
            title={title}
            description={drDescription}
          />
        )}
        {logicalRender(
          !renderDROnly,
          <PDFSoloReportingTable
            card
            id={id + "cr-table"}
            renderGrowth={true}
            watch={creditWatch}
            additionalTransactions={additionalCRTransactions}
            title={title}
            description={crDescription}
          />
        )}
        {destId ? (
          <PdfDestTitle
            id={destId}
            title={title}
            style={{ textAlign: "center", fontSize: 12, fontWeight: "bold" }}
          />
        ) : null}
      </>
    );
};
