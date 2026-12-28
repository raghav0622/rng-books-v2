"use client";

import { IconButton, Stack } from "@/components/ui";
import { notifyIfAway } from "@/core/pwa/notify";
import { tokens } from "@/core/theme/theme";
import { Close, CloudDoneOutlined, CloudOffOutlined, CloudUploadOutlined, ErrorOutline } from "@mui/icons-material";
import { useEffect, useState } from "react";
import { SAVE_FAILED } from "../year/saveFailed";
import { useUnsent } from "../year/sessions";

/** Most changes are with the server before anyone could read a note about them. */
const LONG = 4000;

function useOffline() {
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);
  useEffect(() => {
    const look = () => setOffline(!navigator.onLine);
    window.addEventListener("online", look);
    window.addEventListener("offline", look);
    return () => {
      window.removeEventListener("online", look);
      window.removeEventListener("offline", look);
    };
  }, []);
  return offline;
}

/** A small note at the bottom: no connection, changes that still wait, or one that was not saved. */
export function OfflineNote() {
  const offline = useOffline();
  const unsent = useUnsent();
  const waits = unsent > 0;
  const [state, setState] = useState<"quiet" | "waiting" | "sent">("quiet");
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!waits) return setState((now) => (now === "waiting" ? "sent" : now));
    const timer = window.setTimeout(() => setState("waiting"), offline ? 0 : LONG);
    return () => window.clearTimeout(timer);
  }, [waits, offline]);

  useEffect(() => {
    if (state !== "sent") return;
    notifyIfAway("All changes saved", "What you entered offline is now in your books.");
    const timer = window.setTimeout(() => setState("quiet"), LONG);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    const failed = (event: Event) => setProblem((event as CustomEvent<string>).detail);
    window.addEventListener(SAVE_FAILED, failed);
    return () => window.removeEventListener(SAVE_FAILED, failed);
  }, []);

  const changes = unsent === 1 ? "1 change" : `${unsent} changes`;
  const view =
    problem ? { icon: <ErrorOutline />, label: problem, color: "error.main" }
    : offline ? { icon: <CloudOffOutlined />, label: waits ? `No internet. ${changes} kept on this device` : "No internet. You can go on working", color: tokens.umberDeep }
    : state === "waiting" && waits ? { icon: <CloudUploadOutlined />, label: `Sending ${changes}…`, color: tokens.umberDeep }
    : state === "sent" ? { icon: <CloudDoneOutlined />, label: "All changes saved", color: "success.main" }
    : null;
  if (!view) return null;
  return (
    <Stack
      role="status"
      direction="row"
      alignItems="center"
      spacing={1}
      sx={{
        position: "fixed",
        left: "50%",
        transform: "translateX(-50%)",
        bottom: { xs: "calc(72px + env(safe-area-inset-bottom))", md: 16 },
        zIndex: 1400,
        width: "max-content",
        maxWidth: "min(620px, calc(100vw - 24px))",
        minHeight: 36,
        py: 0.75,
        pl: 1.5,
        pr: problem ? 0.75 : 1.75,
        borderRadius: "10px",
        bgcolor: view.color,
        color: "#fff",
        fontSize: 13.5,
        fontWeight: 600,
        lineHeight: 1.4,
        boxShadow: tokens.shadowMd,
        "& > svg": { fontSize: 20, flexShrink: 0 },
        // "Saved" or "Undo" is there at the moment: this one stands above it.
        "body:has(.MuiSnackbar-root) &": { bottom: { xs: "calc(138px + env(safe-area-inset-bottom))", md: 80 } },
      }}
    >
      {view.icon}
      <span>{view.label}</span>
      {problem ? (
        <IconButton aria-label="Close" onClick={() => setProblem(null)} sx={{ p: 0.75, flexShrink: 0, color: "inherit", "& svg": { fontSize: 18 } }}>
          <Close />
        </IconButton>
      ) : null}
    </Stack>
  );
}
