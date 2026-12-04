"use client";
import { ShortcutIconButton } from "@/components";
import { Delete, Edit, Lock, LockOpen, NoteAdd } from "@mui/icons-material";
import { useAccountAPI } from "../account/_api";
import { AccountBook } from "../account/_schema";
import { useUpdateAccountModal } from "../account/components/UpdateAccountModal";
import { ConfirmPasswordModal } from "../auth";
import { useFYWatch } from "../state";
import { TransactionModal, useVoucherAPI } from "../voucher";
import { ConvertBookButton } from "./ConvertBookDialog";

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

  if (fy.locked) {
    return null;
  }

  return (
    <>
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
      <ConvertBookButton book={account} />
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
