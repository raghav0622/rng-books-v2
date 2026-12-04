"use client";
import { ShortcutIconButton } from "@/components";
import { Delete, Edit, Lock, LockOpen } from "@mui/icons-material";
import { ConfirmPasswordModal } from "../auth";
import { LedgerBook, useLedgerAPI, useUpdateLedgerModal } from "../ledger";
import { useFYWatch } from "../state";
import { useVoucherAPI } from "../voucher";
import { ConvertBookButton } from "./ConvertBookDialog";
import { MergeLedgersButton } from "./MergeLedgersDialog";

export const LedgerToolbar: React.FC<{
  ledger: LedgerBook;
  pushOnDelete?: boolean;
}> = ({ ledger, pushOnDelete }) => {
  const fy = useFYWatch();
  const { deleteVoucher } = useVoucherAPI();
  const { deleteLedger, updateLedgerState } = useLedgerAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateLedgerModal(ledger);

  if (fy.locked) {
    return null;
  }

  return (
    <>
      <ShortcutIconButton
        title={ledger.locked ? "Unlock Ledger" : "Lock Ledger"}
        color="info"
        size="small"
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
      <ConvertBookButton book={ledger} />
      <MergeLedgersButton ledger={ledger} />
      <ShortcutIconButton
        title="Edit Ledger Data"
        color="info"
        size="small"
        onClick={updateModalOpen}
      >
        <Edit fontSize="inherit" />
      </ShortcutIconButton>
      {updateModalContent}
      <ConfirmPasswordModal
        description={`Delete Ledger - ${ledger.name}`}
        onSuccess={() => {
          if (ledger.transactions.length > 0) {
            ledger.transactions.forEach((i) => {
              deleteVoucher(i);
            });
          }
          deleteLedger(ledger.id);
        }}
        push={pushOnDelete ? "/company/" + fy.id : undefined}
      >
        {(open) => (
          <ShortcutIconButton
            title="Delete Ledger"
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
