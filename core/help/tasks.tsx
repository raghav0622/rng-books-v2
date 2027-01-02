import { KeyboardOnly } from "@/core/keyboard/hasKeyboard";
import type { ReactNode } from "react";

/** One thing to do in the app, in a few short points. What is bold stands on a button. */
export type Task = { title: string; points: ReactNode[] };
export type Topic = {
  title: string;
  /** The standard group whose colour it has. */
  tone: string;
  tasks: Task[];
};

const ENTRIES: Topic = {
  title: "Entries",
  tone: "direct-incomes",
  tasks: [
    {
      title: "Make an entry",
      points: [
        <>Press <b>New entry</b>. It is on every page, and on Companies beside the last year.</>,
        <>Type the amount and pick the two books. The round button between them turns CR into DR. Under each book is its balance after the entry.</>,
        <>Books you often use together come first. For one that is missing, type its name and press <b>New ledger</b> or <b>New account</b>.</>,
        <>The amount can be a sum, like 1250*12 or 1000+18%. A date can be short: 5 is the 5th of this month, 5/4 is 5 April, T is today.</>,
        <>For many in a row, use <b>Save and add next</b> on a phone and the tick <b>Next entry after saving</b> on a computer.</>,
        <><b>Many entries</b> is a sheet with a line for each entry, all saved together. There is no limit: new lines come by themselves. Opened in a book, every entry is of that book; on Entries each line has its own. An empty box takes the date and the book from the line above. What you did not save stays there for the next time.</>,
        <KeyboardOnly key="keys">On a keyboard Enter goes to the next box and Shift + Enter back. C and D make it CR or DR, ↑ and ↓ move the date by a day. Enter in the narration saves, Ctrl + Enter saves from anywhere.</KeyboardOnly>,
      ],
    },
    {
      title: "Correct an entry",
      points: [
        <>On Entries press the name of a month to close or open it. The button beside the order does it for all months.</>,
        <>Press the entry, in its book or on Entries. Both books, amount, date, type and narration can be changed.</>,
        <>It keeps its number, and moves only when the new date belongs somewhere else.</>,
        <><b>Move up</b> and <b>Move down</b> in its ⋮ menu change the order of entries with the same date.</>,
        <><b>History</b> in the same menu keeps the last 10 changes.</>,
      ],
    },
    {
      title: "Copy, delete, undo",
      points: [
        <><b>Copy entry</b> and <b>Delete</b> are in the ⋮ menu of the entry. After a delete, <b>Undo</b> stays for 8 seconds.</>,
        <>For many at once, tick them (on a phone press the square with the letters), then <b>Edit</b> or <b>Delete</b> in the bar below.</>,
        <><b>Delete all entries except opening</b> clears one book.</>,
        <>If you save an entry that is in the books already, the app asks once more.</>,
      ],
    },
    {
      title: "One payment for several heads",
      points: [
        <>Press <b>Split</b> in New entry and give each book its amount. A line left empty gets the rest.</>,
        <><b>Less TDS, discount</b> adds a line that is taken off: a bill of ₹50,000 paid as ₹45,000, with ₹5,000 held back as TDS.</>,
        <>The books keep one entry for each head. They are changed, copied and deleted together.</>,
      ],
    },
    {
      title: "Rent, EMI, LIC and school fees",
      points: [
        <>On Entries press <b>Repeating entries</b> and add each one once. Or choose <b>Repeat every month or year</b> in the ⋮ menu of an entry you have.</>,
        <>It can come every month, every 3 or 6 months, or once a year.</>,
        <>Then pick the month and press <b>Add</b>. What is added already cannot be added twice.</>,
        <>For a loan EMI press <b>Split</b>, pick the loan and the interest book, and type the yearly rate. The interest is worked out on what is still owed, and the rest goes to the loan.</>,
      ],
    },
    {
      title: "Keep the bill with its entry",
      points: [
        <>Press the camera or the clip in New entry, or <b>Add attachment</b> in the ⋮ menu later. Photos and PDFs, up to 5 for each entry.</>,
        <>From a payment screenshot the amount, name, date and UPI number are read on your own device and filled in. Check them before you save.</>,
        <>On an Android phone with the app installed, press Share on the screenshot in PhonePe, GPay or the gallery and pick RNG Books.</>,
        <>Sending a file needs the internet.</>,
      ],
    },
    {
      title: "One entry in two companies",
      points: [
        <>For money between you and your firm or HUF, press <b>Also in another company</b> in New entry; on a phone it is called <b>Company</b>.</>,
        <>The company and its two books are filled in from last time. Check them and save.</>,
        <>Change or delete it in one, and the other follows. Attachments stay with the first.</>,
        <>The other company needs the same year, not locked.</>,
      ],
    },
    {
      title: "Bring entries from Excel",
      points: [
        <>Get the blank template from Entries or from a book. Type the first letters of Book and Link Book, or pick them from the list, and write the amount under DR or CR.</>,
        <><b>Import Excel</b> reads the file, and says which rows are in the books already.</>,
        <>Names that are not a book yet are listed: say Account or Ledger, then <b>Create</b>. They wait in Imported Accounts or Imported Ledgers until you give them a group.</>,
      ],
    },
  ],
};

const BOOKS: Topic = {
  title: "Books and groups",
  tone: "secured-loans",
  tasks: [
    {
      title: "Start a company and a year",
      points: [
        <>On Companies press <b>New company</b>, then <b>Add year</b>.</>,
        <>The next year starts from its + tile, on a phone from the ⋮ menu of the company.</>,
        <>You are asked to lock the old year first. Then every closing balance is carried forward.</>,
      ],
    },
    {
      title: "Add accounts and ledgers",
      points: [
        <>Press <b>New book</b>: Account for what you own or owe, Ledger for incomes, expenses and drawings.</>,
        <>Pick its group and type the opening balance. CR adds to the book, DR takes away.</>,
        <><b>Many accounts</b> makes several at once: group, name and opening balance on each line. A list can be pasted from Excel; there Dr is what you have, Cr what you owe.</>,
        <><b>Many ledgers</b> works the same way with group and name: ledgers have no opening balance.</>,
      ],
    },
    {
      title: "Find a book",
      points: [
        <>Accounts and Ledgers show each group as a block with its books and balances. Type in the filter, or sort by name, balance or last entry.</>,
        <>Press a book for a quick look at its last 10 entries, then <b>Full statement</b> for all of it.<KeyboardOnly> Shift + click opens it at once.</KeyboardOnly></>,
      ],
    },
    {
      title: "Read a book",
      points: [
        <>On top are the balance, the opening, and the debit and credit. Press a month to see only its entries.</>,
        <><b>Summary</b> lists every other book once with its net amount under its group and the group's total, Dr on the left and Cr on the right.</>,
        <>Filter by book, narration, amount or date. Sort by date, book, amount or balance.</>,
      ],
    },
    {
      title: "Rename, move, join or lock a book",
      points: [
        <><b>Edit details</b> changes the name and the group, and keeps the account number and IFSC.</>,
        <><b>Convert to ledger</b> or <b>Convert to account</b>, if it was made as the wrong kind.</>,
        <><b>Merge into another ledger</b> makes one of two.</>,
        <><b>Lock account</b> stops every change in it.</>,
      ],
    },
    {
      title: "Money between your own accounts",
      points: [
        <>On Accounts press <b>Account to account</b>. Each transfer is there once with both accounts: the one that got the money Dr, the one it left Cr.</>,
        <>The net of all accounts together is always zero.</>,
      ],
    },
  ],
};

const YEAR: Topic = {
  title: "The year at a glance",
  tone: "duties-taxes",
  tasks: [
    {
      title: "Balance Sheet and Capital A/c",
      points: [
        <>Statements shows both as they come in the report. Press a book or a group for a quick look at it, and <b>Opening capital</b> to change it.</>,
        <><b>Cards</b> shows the same in coloured blocks; on a phone it is the button at the right of the title. This device remembers your choice.</>,
      ],
    },
    {
      title: "Months, and last year beside it",
      points: [
        <>Monthly shows what came in and went out, for all accounts, cash and bank, or one account. Press a month to see where the money came from and went to.</>,
        <><b>Compare</b> puts last year beside it and lists the ledgers that changed the most.</>,
      ],
    },
    {
      title: "Find mistakes",
      points: [
        <>Check books goes through every book and entry: sides that do not agree, cash below zero, balances on the wrong side, cash over the tax limits, TDS to look at, entries made twice, amounts far above the usual, a missed rent or EMI and many more.</>,
        <>Press a line to correct the entry there.</>,
        <>If it is right as it is, press <b>Mark fine</b> or write a <b>Comment</b>. It comes back if the entry changes.</>,
        <>The list for the year end shows what is still open.</>,
      ],
    },
    {
      title: "Search",
      points: [
        <>Search finds books, groups, entries and pages.<KeyboardOnly> Ctrl + K opens it anywhere.</KeyboardOnly></>,
        <>Type “rent 45000” in it to make that entry.</>,
      ],
    },
    {
      title: "Calculators",
      points: [
        <>An adding machine with its paper tape, GST, TDS, interest, loan EMI, FD and RD, depreciation, percent, cost and price, due dates, an amount in words, and a cash count by notes.</>,
        <><b>Copy</b> gives the working as text. <b>New entry</b> takes the answer into the books.</>,
        <>The rates are those of FY 2026-27. Type over any that is different for you.</>,
      ],
    },
  ],
};

const PAPERS: Topic = {
  title: "Reports, parties and the bank",
  tone: "bank-accounts",
  tasks: [
    {
      title: "Get a PDF or Excel",
      points: [
        <>Press <b>Report</b> and pick the year, a quarter or a month.</>,
        <>Then <b>Full report</b>, <b>This book</b>, or <b>Custom</b>, where you choose the parts and the books.</>,
        <>For a quarter or a month the books begin with the balance brought forward, and the Balance Sheet is as on the last day.</>,
        <>The Excel file has the Balance Sheet, the Trial Balance and every entry, ready for your CA.</>,
      ],
    },
    {
      title: "Send a party its statement",
      points: [
        <>Open its book, press <b>Report</b>, then <b>This book</b> and <b>Create PDF</b>.</>,
        <><b>Share on WhatsApp</b> sends the file itself from a phone. On a computer WhatsApp opens, and you attach the file from your downloads.</>,
      ],
    },
    {
      title: "Balance confirmation letter",
      points: [
        <>In the book of a party press <b>Balance confirmation</b>; on a phone it is in the ⋮ at the top. Check the name and the date, and add their PAN and address if you have them.</>,
        <>The letter has the balance in figures and words, both PANs, a place for both to sign and, if you like, all entries.</>,
      ],
    },
    {
      title: "Interest on a loan",
      points: [
        <>In the book of the loan or the person press <b>Interest</b>; on a phone it is in the ⋮ at the top. Type the rate, % a year or ₹ on 100 a month, and the days.</>,
        <>It is worked out on what was owed on each day, so a part payment counts from its own date.</>,
        <><b>Make the entry</b> puts it in the books. Next time it starts from the day after.</>,
      ],
    },
    {
      title: "Match with the bank",
      points: [
        <>Open the bank account and press <b>Match bank</b>; on a phone it is in the ⋮ at the top. Choose the statement: PDF, Excel or CSV. It is read on your device and not uploaded.</>,
        <>You see what matches, what is missing and where the amount differs. For missing lines the other book is filled in from earlier entries. Check them and press <b>Add</b>.</>,
        <>The bank reconciliation below it explains the difference. <b>PDF</b> keeps it.</>,
        <>With the cheque or UPI number written in an entry, the two are paired even when the dates differ.</>,
        <>A scanned statement, which is only a photo, cannot be read.</>,
      ],
    },
  ],
};

const SAFE: Topic = {
  title: "Safe, and on every device",
  tone: "deposits-asset",
  tasks: [
    {
      title: "Take a backup",
      points: [
        <>On Companies the cloud button of a company downloads all its years in one file. Attachments are not in it.</>,
        <>Once a week a copy is saved in the cloud too. The clock button shows the last four, and <b>Back up now</b> makes one.</>,
        <><b>Restore</b> adds the backup as a new company. Nothing you have is changed.</>,
      ],
    },
    {
      title: "Get entries back",
      points: [
        <>Open the year, then Check books. In <b>Get entries back</b> choose lost entries, deleted entries, a cloud copy or a backup file.</>,
        <>You see the list first. Nothing changes until you press <b>Put back</b>.</>,
      ],
    },
    {
      title: "Close a year",
      points: [
        <>Look through Check books, then lock the year from the ⋮ menu of the company.</>,
        <>The latest year can be unlocked again. Once the next one has started, the old one stays locked, so its figures stay as filed.</>,
      ],
    },
    {
      title: "Install it on your phone",
      points: [
        <>Press the round letter at the top right and choose <b>Install app</b>. It opens full screen, also without internet, and updates itself.</>,
        <>Hold its icon for New entry and Entries.</>,
      ],
    },
    {
      title: "Work without internet",
      points: [
        <>The years you open are kept on the device. An entry is saved there at once and sent when there is a connection. A note tells you when all of it is saved.</>,
        <>Two devices can work in the same year: new entries of both are kept.</>,
        <>If another device has changed an entry meanwhile, your change to it is not made, and a note says so.</>,
        <>Do not clear the browser data while changes are waiting.</>,
      ],
    },
    {
      title: "Get reminders",
      points: [
        <>Choose <b>Notifications</b> in your account menu: repeating entries that are due, a reminder at your time on days without an entry, and reports that finish while the app is in the background.</>,
        <>The choice is for this device only.</>,
      ],
    },
    {
      title: "Lock the app",
      points: [
        <>Choose <b>App lock</b> in your account menu. The app then asks for the fingerprint, face or PIN of this device after a minute away, or the time you set.</>,
        <><b>Lock now</b> locks it at once. If the device does not know you, your RNG Books password opens it.</>,
      ],
    },
  ],
};

const QUESTIONS: Topic = {
  title: "Questions",
  tone: "sundry-debtors",
  tasks: [
    { title: "Why is my bank Dr when it has money?", points: [<>In Indian books a bank is a real account, something you own. Money in it is a debit balance, so a healthy bank account reads Dr.</>] },
    { title: "Account or ledger?", points: [<>An account is something you own or owe, on the Balance Sheet. A ledger is an income, an expense or a drawing, in Capital A/c.</>] },
    { title: "What is “one total line” on a group?", points: [<>With <b>Show as one total line in statements</b> a group with many small books takes one line in the statement, and has its own statement with every book below it.</>] },
    { title: "Can I change a closed year?", points: [<>Only the latest one: unlock it from the ⋮ menu of its company. After the next year has started it cannot be unlocked.</>] },
    { title: "Do the standard groups change what I have?", points: [<>No. New years start with them. In an older year they come only when you press <b>Add standard groups</b>, and names already there are left out.</>] },
    { title: "I forgot my password", points: [<>On the sign-in page press <b>Forgot password?</b> and type your email. You get a link to set a new one. Look in spam too.</>] },
  ],
};

export const TOPICS = [ENTRIES, BOOKS, PAPERS, YEAR, SAFE, QUESTIONS];
