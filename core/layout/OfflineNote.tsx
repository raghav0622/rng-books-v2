"use client";

import { CloudDoneOutlined, CloudOffOutlined, ErrorOutline } from "@mui/icons-material";
import { Chip } from "@mui/material";
import { waitForPendingWrites } from "firebase/firestore";
import { useEffect, useState } from "react";
import { useFirestore } from "reactfire";

type Note = "offline" | "syncing" | "synced" | "failed" | null;

/** A small note at the bottom while there is no connection, and when it is back. */
export function OfflineNote() {
  const db = useFirestore();
  const [note, setNote] = useState<Note>(() =>
    typeof navigator !== "undefined" && !navigator.onLine ? "offline" : null
  );

  useEffect(() => {
    let timer = 0;
    const offline = () => {
      window.clearTimeout(timer);
      setNote("offline");
    };
    const online = () => {
      setNote((current) => {
        if (current !== "offline") return current;
        waitForPendingWrites(db).then(
          () => {
            setNote("synced");
            timer = window.setTimeout(() => setNote(null), 4000);
          },
          () => setNote("failed")
        );
        return "syncing";
      });
    };
    const failed = () => setNote("failed");
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    window.addEventListener("rng:offline-save-failed", failed);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      window.removeEventListener("rng:offline-save-failed", failed);
    };
  }, [db]);

  if (!note) return null;
  const view = {
    offline: { icon: <CloudOffOutlined />, label: "Offline · changes are kept on this device", color: "#3F3F46" },
    syncing: { icon: <CloudOffOutlined />, label: "Back online · sending changes…", color: "#3F3F46" },
    synced: { icon: <CloudDoneOutlined />, label: "All changes saved", color: "#15803D" },
    failed: { icon: <ErrorOutline />, label: "A change made offline could not be saved. Reload the page.", color: "#B42318" },
  }[note];
  return (
    <Chip
      role="status"
      icon={view.icon}
      label={view.label}
      onDelete={note === "failed" ? () => setNote(null) : undefined}
      sx={{
        position: "fixed",
        left: "50%",
        transform: "translateX(-50%)",
        bottom: { xs: "calc(72px + env(safe-area-inset-bottom))", md: 16 },
        zIndex: 1400,
        bgcolor: view.color,
        color: "#fff",
        maxWidth: "calc(100vw - 24px)",
        boxShadow: 3,
        "& .MuiChip-icon, & .MuiChip-deleteIcon": { color: "#fff" },
      }}
    />
  );
}
