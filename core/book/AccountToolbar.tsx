"use client";
import { ShortcutIconButton } from "@/components";
import { DeleteOutline, EditOutlined, LockOpenOutlined, LockOutlined } from "@mui/icons-material";
import { useAccountAPI } from "../account/_api";
import { AccountBook } from "../account/_schema";
import { useUpdateAccountModal } from "../account/components/UpdateAccountModal";
import { ConfirmPasswordModal } from "../auth";
import { useFYWatch } from "../state";
import { ConvertBookButton } from "./ConvertBookDialog";
import { deleteBookNote } from "./deleteBookNote";
import { ClearBookEntriesButton } from "../voucher/components/DeleteEntriesDialog";

export const AccountToolbar: React.FC<{
  account: AccountBook;
  pushOnDelete?: boolean;
}> = ({ account, pushOnDelete }) => {
  const fy = useFYWatch();
  const { deleteAccount, updateAccountState } = useAccountAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateAccountModal(account);

  if (fy.locked) {
    return null;
  }

  return (
    <>
      <ShortcutIconButton
        title={account.locked ? "Unlock account" : "Lock account"}
        color="info"
        size="small"
        onClick={() =>
          updateAccountState(account.id, (prev) => ({ locked: !!!prev.locked }))
        }
      >
        {account.locked ? (
          <LockOutlined fontSize="inherit" />
        ) : (
          <LockOpenOutlined fontSize="inherit" />
        )}
      </ShortcutIconButton>
      <ConvertBookButton book={account} />
      <ShortcutIconButton
        title="Edit details"
        color="info"
        size="small"
        onClick={updateModalOpen}
      >
        <EditOutlined fontSize="inherit" />
      </ShortcutIconButton>
      {updateModalContent}
      <ClearBookEntriesButton book={account} />
      <ConfirmPasswordModal
        title={`Delete ${account.name}?`}
        note={deleteBookNote(account.transactionCount)}
        onSuccess={() => deleteAccount(account.id)}
        push={pushOnDelete ? "/company/" + fy.id : undefined}
      >
        {(open) => (
          <ShortcutIconButton
            title="Delete account"
            color="error"
            size="small"
            onClick={open}
          >
            <DeleteOutline fontSize="inherit" />
          </ShortcutIconButton>
        )}
      </ConfirmPasswordModal>
    </>
  );
};
