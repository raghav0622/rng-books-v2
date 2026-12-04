"use client";
import { ShortcutIconButton } from "@/components";
import { Delete, Edit } from "@mui/icons-material";
import { ConfirmPasswordModal } from "../../auth";
import { useFYWatch } from "../../state";
import { useGroupAPI } from "../_api";
import { Group } from "../_schema";
import { useUpdateGroupModal } from "./UpdateGroupModal";

export const GroupToolbar: React.FC<{
  group: Group;
  shortcut?: boolean;
}> = ({ group: group, shortcut }) => {
  const fy = useFYWatch();
  const { deleteGroup } = useGroupAPI();
  const { open: updateModalOpen, content: updateModalContent } =
    useUpdateGroupModal(group);
  if (fy.locked || !group.editable) {
    return null;
  }
  return (
    <>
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
