"use client";
import ShortcutIconButton from "@/components/ShortcutIconButton";
import { ConfirmPasswordModal } from "@/core/components";
import { Delete, Edit, Lock, LockOpen } from "@mui/icons-material";
import { TransactionModal, useVoucherAPI } from "../../voucher";
import { useAccountAPI } from "../_api";
import { AccountBook } from "../_schema";
import { useUpdateAccountModal } from "./UpdateAccountModal";

export const AccountToolbar: React.FC<{
  account: AccountBook;
  shortcut?: boolean;
}> = ({ account, shortcut }) => {
  const { deleteVoucher } = useVoucherAPI();
  const { deleteAccount, updateAccountState } = useAccountAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateAccountModal(account);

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
            Transact
          </ShortcutIconButton>
        )}
      </TransactionModal>
      <div style={{ flexGrow: 1 }} />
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
    </>
  );
};

export default AccountToolbar;
