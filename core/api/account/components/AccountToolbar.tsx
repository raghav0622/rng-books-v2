"use client";
import ShortcutIconButton from "@/components/ShortcutIconButton";
import { ConfirmPasswordModal } from "@/core/components";
import { logicalRender } from "@/schema-utils";
import {
  Delete,
  Download,
  Edit,
  Lock,
  LockOpen,
  NoteAdd,
} from "@mui/icons-material";
import { Document, usePDF } from "@react-pdf/renderer";
import FileSaver from "file-saver";
import { PDFBookStatementsPages, useReportData } from "../../book";
import { Company } from "../../company";
import { FY } from "../../fy";
import { useFYWatch } from "../../state";
import { Book, TransactionModal, useVoucherAPI } from "../../voucher";
import { useAccountAPI } from "../_api";
import { AccountBook } from "../_schema";
import { useUpdateAccountModal } from "./UpdateAccountModal";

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
  page?: boolean;
}> = ({ account, shortcut, page }) => {
  const fy = useFYWatch();
  const { deleteVoucher } = useVoucherAPI();
  const { deleteAccount, updateAccountState } = useAccountAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateAccountModal(account);
  const [instance, updateInstance] = usePDF({
    document: <PDFStatement fy={fy} book={account} />,
  });

  return (
    <>
      <div style={{ flexGrow: 1 }} />
      {logicalRender(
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
      )}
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
        title={account.locked ? "Unfreeze Account" : "Freeze Account"}
        color="info"
        size="small"
        shortcut={shortcut ? "SHIFT+L" : undefined}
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
        shortcut={shortcut ? "SHIFT+E" : undefined}
        onClick={updateModalOpen}
      >
        <Edit fontSize="inherit" />
      </ShortcutIconButton>
      {updateModalContent}
      {logicalRender(
        !page,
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
          // push={"/company/" + id}
        >
          {(open) => (
            <ShortcutIconButton
              title="Delete Account"
              shortcut={shortcut ? "SHIFT+E" : undefined}
              color="error"
              size="small"
              onClick={open}
            >
              <Delete fontSize="inherit" />
            </ShortcutIconButton>
          )}
        </ConfirmPasswordModal>
      )}
    </>
  );
};

export default AccountToolbar;
