"use client";
import ShortcutIconButton from "@/components/ShortcutIconButton";
import { ConfirmPasswordModal } from "@/core/components";
import { Delete, Edit, Lock, LockOpen } from "@mui/icons-material";
import { Button } from "@mui/material";
import { useAccountAPI } from "../_api";
import { AccountBook } from "../_schema";
import { useUpdateAccountModal } from "./UpdateAccountModal";

const AccountToolbar: React.FC<{
  account: AccountBook;
  shortcut?: boolean;
}> = ({ account, shortcut }) => {
  const { deleteAccount, updateAccountState } = useAccountAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateAccountModal(account);
  return (
    <>
      <Button size="small">Transact</Button>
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
