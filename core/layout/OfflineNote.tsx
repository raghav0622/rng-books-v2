"use client";

import { IconButton, Stack } from "@/components/ui";
import { notifyIfAway } from "@/core/pwa/notify";
import { GREEN, GREEN_LIGHT, RED, RED_LIGHT, tokens } from "@/core/theme/tokens";
import { Close, CloudDoneOutlined, CloudOffOutlined, CloudUploadOutlined, ErrorOutline } from "@mui/icons-material";
import { useEffect, useState } from "react";
import { SAVE_FAILED } from "../year/saveFailed";
import { useUnsent } from "../year/sessions";
import { SIDEBAR_WIDTH } from "./constants";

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

/**
 * A small note at the lower edge: no connection, changes that still wait, or one
 * that was not saved. What else stands there moves up for it (`aboveEdge`), and
 * an open drawer covers it, except when something went wrong. `low`: no bar below it.
 */
export function OfflineNote({ low }: { low: boolean }) {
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
    problem ? { icon: <ErrorOutline />, label: problem, ground: RED_LIGHT, color: RED }
    : offline ? { icon: <CloudOffOutlined />, label: waits ? `No internet. ${changes} kept on this device` : "No internet. You can go on working", ground: tokens.sand, color: tokens.ink }
    : state === "waiting" && waits ? { icon: <CloudUploadOutlined />, label: `Sending ${changes}…`, ground: tokens.sand, color: tokens.ink }
    : state === "sent" ? { icon: <CloudDoneOutlined />, label: "All changes saved", ground: GREEN_LIGHT, color: GREEN }
    : null;
  if (!view) return null;
  return (
    <Stack
      role="status"
      data-note={problem ? undefined : ""}
      direction="row"
      alignItems="center"
      spacing={1}
      sx={{
        position: "fixed",
        // In the middle of the page, not of the window.
        left: { xs: "50%", md: low ? "50%" : `calc(50% + ${SIDEBAR_WIDTH / 2}px)` },
        transform: "translateX(-50%)",
        bottom: { xs: `calc(${low ? 14 : 74}px + env(safe-area-inset-bottom))`, md: 14 },
        zIndex: problem ? 1400 : 1090,
        width: "max-content",
        maxWidth: "min(620px, calc(100vw - 24px))",
        minHeight: 36,
        py: 0.75,
        pl: 1.5,
        pr: problem ? 0.75 : 1.75,
        borderRadius: "14px",
        bgcolor: view.ground,
        color: view.color,
        fontSize: 13.5,
        fontWeight: 600,
        lineHeight: 1.4,
        boxShadow: `0 0 0 1px rgba(44,40,36,.09), ${tokens.shadowMd}`,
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
