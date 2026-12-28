"use client";

import { SettingChoice } from "@/components/SettingChoice";
import { tray } from "@/core/theme/theme";
import { Alert, Button, DialogActions, DialogContent, DialogTitle, TextField } from "@mui/material";
import { Box, CloseButton, Dialog, Typography } from "@/components/ui";
import { useEffect, useState } from "react";
import { isInstalled, isIos } from "../layout/InstallApp";
import { NotifyState, allowNotifications, notifyState, saveNotifySettings, serviceWorker, showNow, useNotifySettings } from "./notify";

export function NotificationsDialog({ onClose }: { onClose: () => void }) {
  const settings = useNotifySettings();
  const [state, setState] = useState<NotifyState>(notifyState);
  const [running, setRunning] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    serviceWorker().then((registration) => setRunning(!!registration));
  }, []);
  const off = state !== "on";
  const needsInstall = state === "none" && isIos() && !isInstalled();

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>
        Notifications
        <CloseButton onClick={onClose} />
      </DialogTitle>
      <DialogContent>
        {needsInstall ? (
          <Alert severity="info">On iPhone and iPad, first add RNG Books to the Home Screen (Share, then Add to Home Screen) and open it from there.</Alert>
        ) : state === "none" ? (
          <Alert severity="info">This browser cannot show notifications.</Alert>
        ) : state === "blocked" ? (
          <Alert severity="warning">Notifications are blocked for RNG Books. Allow them in the browser&apos;s site settings (the icon left of the address), then open this again.</Alert>
        ) : !running ? (
          <Alert severity="info">Notifications work in the live app, not on this development server.</Alert>
        ) : state === "off" ? (
          <Alert
            severity="info"
            icon={false}
            action={
              <Button variant="contained" size="small" onClick={async () => setState(await allowNotifications())}>
                Turn on
              </Button>
            }
          >
            Off on this device.
          </Alert>
        ) : note ? (
          <Alert severity="success">{note}</Alert>
        ) : null}
        <Box sx={{ ...tray, mt: 0.75, opacity: off ? 0.55 : 1 }}>
          <SettingChoice
            title="Repeating entries due"
            text="Rent, EMI: at 9 in the morning on the day, if not added yet. LIC and others that come every few months: a week before too."
            checked={settings.monthly}
            disabled={off}
            onChange={(monthly) => saveNotifySettings({ monthly })}
          />
          <SettingChoice
            title="Daily reminder"
            text="Only on days nothing was entered."
            checked={settings.daily}
            disabled={off}
            onChange={(daily) => saveNotifySettings({ daily })}
          >
            <TextField
              type="time"
              size="small"
              value={settings.dailyAt}
              disabled={off || !settings.daily}
              onChange={(event) => event.target.value && saveNotifySettings({ dailyAt: event.target.value })}
              inputProps={{ "aria-label": "Time of the daily reminder" }}
              sx={{ width: 112 }}
            />
          </SettingChoice>
          <SettingChoice
            title="Finished in the background"
            text="A report is ready, or offline changes were sent."
            checked={settings.background}
            disabled={off}
            onChange={(background) => saveNotifySettings({ background })}
          />
        </Box>
        <Typography sx={{ mt: 1, fontSize: 12, color: "text.secondary" }}>
          For this device only. Reminders are on time while the app is open. When it is closed, the installed app on Android, Chrome and Edge shows them when the device wakes it, which can be hours late; iPhone shows them when you next open the app.
        </Typography>
      </DialogContent>
      {state === "on" && running ? (
        <DialogActions>
          <Button variant="outlined" onClick={async () => setNote((await showNow("RNG Books", "Notifications work on this device.")) ? "Sent. Not seen? Check that your device allows this browser to notify." : "It could not be shown.")}>
            Send a test
          </Button>
        </DialogActions>
      ) : null}
    </Dialog>
  );
}
