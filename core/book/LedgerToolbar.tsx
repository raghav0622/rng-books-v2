"use client";
import { ShortcutIconButton } from "@/components";
import { DeleteOutline, EditOutlined, LockOpenOutlined, LockOutlined } from "@mui/icons-material";
import { ConfirmPasswordModal } from "../auth";
import { LedgerBook, useLedgerAPI, useUpdateLedgerModal } from "../ledger";
import { useFYWatch } from "../state";
import { ConvertBookButton } from "./ConvertBookDialog";
import { deleteBookNote } from "./deleteBookNote";
import { ClearBookEntriesButton } from "../voucher/components/DeleteEntriesDialog";
import { MergeLedgersButton } from "./MergeLedgersDialog";

export const LedgerToolbar: React.FC<{
  ledger: LedgerBook;
  pushOnDelete?: boolean;
}> = ({ ledger, pushOnDelete }) => {
  const fy = useFYWatch();
  const { deleteLedger, updateLedgerState } = useLedgerAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateLedgerModal(ledger);

  if (fy.locked) {
    return null;
  }

  return (
    <>
      <ShortcutIconButton
        title={ledger.locked ? "Unlock ledger" : "Lock ledger"}
        color="info"
        size="small"
        onClick={() =>
          updateLedgerState(ledger.id, (prev) => ({ locked: !!!prev.locked }))
        }
      >
        {ledger.locked ? (
          <LockOutlined fontSize="inherit" />
        ) : (
          <LockOpenOutlined fontSize="inherit" />
        )}
      </ShortcutIconButton>
      <ConvertBookButton book={ledger} />
      <MergeLedgersButton ledger={ledger} />
      <ShortcutIconButton
        title="Edit details"
        color="info"
        size="small"
        onClick={updateModalOpen}
      >
        <EditOutlined fontSize="inherit" />
      </ShortcutIconButton>
      {updateModalContent}
      <ClearBookEntriesButton book={ledger} />
      <ConfirmPasswordModal
        title={`Delete ${ledger.name}?`}
        note={deleteBookNote(ledger.transactionCount)}
        onSuccess={() => deleteLedger(ledger.id)}
        push={pushOnDelete ? "/company/" + fy.id : undefined}
      >
        {(open) => (
          <ShortcutIconButton
            title="Delete ledger"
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
