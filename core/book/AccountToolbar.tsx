"use client";
import { ShortcutIconButton } from "@/components";
import { Delete, Edit, Lock, LockOpen, NoteAdd } from "@mui/icons-material";
import { Document } from "@react-pdf/renderer";
import { useAccountAPI } from "../account/_api";
import { AccountBook } from "../account/_schema";
import { useUpdateAccountModal } from "../account/components/UpdateAccountModal";
import { ConfirmPasswordModal } from "../auth";
import { Company } from "../company";
import { FY } from "../fy";
import { PDFBookStatementsPages, useReportData } from "../report-pdf";
import { useFYWatch } from "../state";
import { Book, TransactionModal, useVoucherAPI } from "../voucher";

const PDFStatement: React.FC<{ fy: FY & { company: Company }; book: Book }> = ({
  fy,
  book,
}) => {
  const { company, getBookData } = useReportData(fy);

  return (
    <Document>
      <PDFBookStatementsPages
        getBookData={getBookData}
        book={book}
        company={company}
        fy={fy}
      />
    </Document>
  );
};

export const AccountToolbar: React.FC<{
  account: AccountBook;
  shortcut?: boolean;
  pushOnDelete?: boolean;
}> = ({ account, shortcut, pushOnDelete }) => {
  const fy = useFYWatch();
  const { deleteVoucher } = useVoucherAPI();
  const { deleteAccount, updateAccountState } = useAccountAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateAccountModal(account);

  // const [instance, updateInstance] = usePDF({
  //   document: <PDFStatement fy={fy} book={account} />,
  // });

  return (
    <>
      <div style={{ flexGrow: 1 }} />
      {/* {logicalRender(
        !!instance.blob && !!page,
        <ShortcutIconButton
          size="small"
          title="Download Statement"
          color="primary"
          shortcut={shortcut ? "SHIFT+P" : undefined}
          onClick={() => {
            FileSaver.saveAs(
              //@ts-expect-error
              instance.blob,
              fy.company.name + "-" + account.name + "-statement-" + fy.name
            );
          }}
        >
          <Download fontSize="inherit" />
        </ShortcutIconButton>
      )} */}
      <TransactionModal book={account}>
        {(open) => (
          <ShortcutIconButton
            title={"Transact"}
            color="info"
            size="small"
            shortcut={shortcut ? "SHIFT+T" : undefined}
            onClick={open}
          >
            <NoteAdd fontSize="inherit" />
          </ShortcutIconButton>
        )}
      </TransactionModal>
      <ShortcutIconButton
        title={account.locked ? "Unlock Account" : "Lock Account"}
        color="info"
        size="small"
        onClick={() =>
          updateAccountState(account.id, (prev) => ({ locked: !!!prev.locked }))
        }
      >
        {account.locked ? (
          <Lock fontSize="inherit" />
        ) : (
          <LockOpen fontSize="inherit" />
        )}
      </ShortcutIconButton>
      <ShortcutIconButton
        title="Edit Account Data"
        color="info"
        size="small"
        onClick={updateModalOpen}
      >
        <Edit fontSize="inherit" />
      </ShortcutIconButton>
      {updateModalContent}
      <ConfirmPasswordModal
        description={`Delete Account - ${account.name}`}
        onSuccess={() => {
          if (account.transactions.length > 0) {
            account.transactions.forEach((i) => {
              deleteVoucher(i);
            });
          }
          deleteAccount(account.id);
        }}
        push={pushOnDelete ? "/company/" + fy.id : undefined}
      >
        {(open) => (
          <ShortcutIconButton
            title="Delete Account"
            color="error"
            size="small"
            onClick={open}
          >
            <Delete fontSize="inherit" />
          </ShortcutIconButton>
        )}
      </ConfirmPasswordModal>
    </>
  );
};
