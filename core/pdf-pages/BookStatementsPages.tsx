import { Page, Text, View } from "@react-pdf/renderer";
import React from "react";
import { Book, Company, FY } from "../api";
import { PDFBookStatement } from "../pdf-components/_BookStatement";

const BookStatementsPages: React.FC<{
  fy: FY;
  company: Company;
  books: Book[];
  title: string;
  getBookData: (id: string) => Book;
}> = ({ fy, company, books, getBookData, title }) => {
  return (
    <Page
      wrap
      size="A4"
      style={{
        padding: "16px",
        paddingLeft: "50px",
        fontSize: "10px",
      }}
    >
      <View
        fixed
        style={{
          marginBottom: "16px",
          display: "flex",
          padding: "8px",
          gap: "8px",
          border: "1px solid #000",
          flexDirection: "row",
          width: "100%",
        }}
      >
        <Text>{company.name}</Text>
        <Text style={{ flexGrow: 1 }}></Text>
        <Text>
          {title} - {fy.name}
        </Text>
      </View>
      <View
        style={{
          display: "flex",
          gap: "16px",
          flexDirection: "column",
          flexWrap: "wrap",
          fontSize: "10px",
        }}
      >
        {!!books.length
          ? books.map((i) => (
              <PDFBookStatement
                key={"statement-book-" + i.id}
                getBookData={getBookData}
                book={i}
                description={i.subCategory}
                title={i.name}
              />
            ))
          : null}
      </View>
      <View style={{ flex: "1 0 auto" }} />
      <View
        fixed
        style={{
          marginTop: "16px",
          display: "flex",
          padding: "8px",
          gap: "8px",
          border: "1px solid #000",
          flexDirection: "row",
          width: "100%",
        }}
      >
        <Text
          style={{ textAlign: "right" }}
          render={({ subPageNumber, subPageTotalPages }) => (
            <>
              Page No.{subPageNumber} of {subPageTotalPages}
            </>
          )}
        />
        <Text style={{ flexGrow: 1 }}></Text>
        <Text>
          {title} - {fy.name}
        </Text>
      </View>
    </Page>
  );
};

export default BookStatementsPages;
