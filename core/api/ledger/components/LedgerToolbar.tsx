"use client";
import ShortcutIconButton from "@/components/ShortcutIconButton";
import { ConfirmPasswordModal } from "@/core/components";
import { Delete, Edit, Lock, LockOpen } from "@mui/icons-material";
import { useLedgerAPI } from "../_api";
import { LedgerBook } from "../_schema";
import { useUpdateLedgerModal } from "./UpdateLedgerModal";

const LedgerToolbar: React.FC<{
  ledger: LedgerBook;
  shortcut?: boolean;
}> = ({ ledger, shortcut }) => {
  const { deleteLedger, updateLedgerState } = useLedgerAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateLedgerModal(ledger);
  return (
    <>
      <div style={{ flexGrow: 1 }} />
      <ShortcutIconButton
        title={ledger.locked ? "Unfreeze Ledger" : "Freeze Ledger"}
        color="info"
        size="small"
        shortcut={shortcut ? "SHIFT+L" : undefined}
        onClick={() =>
          updateLedgerState(ledger.id, (prev) => ({ locked: !!!prev.locked }))
        }
      >
        {ledger.locked ? (
          <Lock fontSize="inherit" />
        ) : (
          <LockOpen fontSize="inherit" />
        )}
      </ShortcutIconButton>
      <ShortcutIconButton
        title="Edit Ledger Data"
        color="info"
        size="small"
        shortcut={shortcut ? "SHIFT+E" : undefined}
        onClick={updateModalOpen}
      >
        <Edit fontSize="inherit" />
      </ShortcutIconButton>
      {updateModalContent}
      <ConfirmPasswordModal
        description={`Delete Ledger - ${ledger.name}`}
        onSuccess={() => {
          deleteLedger(ledger.id);
        }}
        // push={"/company/" + id}
      >
        {(open) => (
          <ShortcutIconButton
            title="Delete Ledger"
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

export default LedgerToolbar;
