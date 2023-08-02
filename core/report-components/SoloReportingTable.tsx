import { currency, logicalRender } from "@/schema-utils";
import { ButtonBase, Card, Typography } from "@mui/material";
import Link from "next/link";
import React from "react";
import { WatchBookOrGroup, useFYState } from "../api";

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
  const fy = useFYState();
  const isBook = book.recordType === "book";
  const isAccount = isBook && book.type === "Account";

  const href = isBook
    ? isAccount
      ? "/company/" + fy.id + "/account/" + book.id
      : "/company/" + fy.id + "/ledger/" + book.id
    : "/company/" + fy.id + "/group/" + book.id;

  return (
    <ButtonBase
      sx={{
        display: "flex",
        p: 1,
        boxShadow: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        "&:hover": {
          borderColor: "primary.light",
        },
      }}
      LinkComponent={Link}
      href={href}
    >
      <Typography
        variant="body1"
        flexGrow={1}
        textAlign={"left"}
        noWrap
        fontWeight={500}
      >
        {book.name}
      </Typography>
      <Typography textAlign={"right"} variant="body1">
        {currency(book.balance)}
      </Typography>
    </ButtonBase>
  );
};

const SimpleEntry: React.FC<{ transaction: ViewTransaction }> = ({
  transaction,
}) => {
  return (
    <Card
      sx={{
        display: "flex",
        p: 1,
        boxShadow: 0,
        border: 1,
        borderColor: "divider",
      }}
    >
      <Typography variant="body1" flexGrow={1} noWrap fontWeight={800}>
        {transaction.name}
      </Typography>
      <Typography variant="body1" fontWeight={800}>
        {currency(transaction.balance)}
      </Typography>
    </Card>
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
        <Card
          sx={{
            display: "flex",
            p: 1,
            boxShadow: 0,
          }}
        >
          <Typography
            variant="h6"
            flexGrow={1}
            noWrap
            textAlign={"center"}
            fontWeight={700}
          >
            {title}
          </Typography>
        </Card>
      )}
      {logicalRender(
        !!description,
        <Card
          sx={{
            display: "flex",
            p: 1,
            boxShadow: 0,
          }}
        >
          <Typography
            variant="subtitle2"
            flexGrow={1}
            noWrap
            fontWeight={600}
            fontStyle={"italic"}
            textAlign={"center"}
          >
            {description}
          </Typography>
        </Card>
      )}
    </>
  );
};

export const SoloReportingTable: React.FC<{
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
    <Card
      sx={{
        flexGrow: 1,
        display: "flex",
        flexDirection: "column",
        p: card ? 2 : 0,
        gap: 1,
        boxShadow: 0,
        border: card ? 1 : 0,
        borderColor: "primary.main",
      }}
    >
      <TitleOrDescription title={title} />
      <TitleOrDescription description={description} />
      {addTransactions.map((row) => (
        <SimpleEntry transaction={row} key={id + row.name} />
      ))}
      {watch.map((watch) => {
        return <BookEntry key={id + watch.id} book={watch} />;
      })}
      {logicalRender(renderGrowth, <div style={{ flexGrow: 1 }} />)}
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
    </Card>
  );
};
