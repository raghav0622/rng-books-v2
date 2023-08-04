"use client";
import ShortcutIconButton from "@/components/ShortcutIconButton";
import { ConfirmPasswordModal } from "@/core/components";
import { Delete, Edit } from "@mui/icons-material";
import { useGroupAPI } from "../_api";
import { Group } from "../_schema";
import { useUpdateGroupModal } from "./UpdateGroupModal";

const GroupToolbar: React.FC<{
  group: Group;
  shortcut?: boolean;
}> = ({ group: group, shortcut }) => {
  const { deleteGroup } = useGroupAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateGroupModal(group);
  if (!!!group.editable) {
    return null;
  }
  return (
    <>
      <div style={{ flexGrow: 1 }} />
      <ShortcutIconButton
        title="Edit Group Data"
        color="info"
        size="small"
        shortcut={shortcut ? "SHIFT+E" : undefined}
        onClick={updateModalOpen}
      >
        <Edit fontSize="inherit" />
      </ShortcutIconButton>

      {updateModalContent}
      <ConfirmPasswordModal
        description={`Delete Group - ${group.name}`}
        onSuccess={() => {
          deleteGroup(group.id);
        }}
        // push={"/company/" + id}
      >
        {(open) => (
          <ShortcutIconButton
            title="Delete Group"
            shortcut={shortcut ? "SHIFT+DELETE" : undefined}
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

export default GroupToolbar;
