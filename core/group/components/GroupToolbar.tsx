"use client";
import { ShortcutIconButton } from "@/components";
import { DeleteOutline, EditOutlined } from "@mui/icons-material";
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
        title="Edit group"
        color="info"
        size="small"
        shortcut={shortcut ? "SHIFT+E" : undefined}
        onClick={updateModalOpen}
      >
        <EditOutlined fontSize="inherit" />
      </ShortcutIconButton>

      {updateModalContent}
      <ConfirmPasswordModal
        title={`Delete ${group.name}?`}
        note="Its books and groups stay: they move to the group above it."
        onSuccess={() => {
          deleteGroup(group.id);
        }}
        // push={"/company/" + id}
      >
        {(open) => (
          <ShortcutIconButton
            title="Delete group"
            shortcut={shortcut ? "SHIFT+DELETE" : undefined}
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

export default GroupToolbar;
