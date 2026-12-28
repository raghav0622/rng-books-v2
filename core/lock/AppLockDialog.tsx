"use client";

import { SettingChoice, SettingRow } from "@/components/SettingChoice";
import { Alert, Button, DialogActions, DialogContent, DialogTitle, Divider, MenuItem, TextField } from "@mui/material";
import { Dialog, Stack, Typography } from "@/components/ui";
import { useEffect, useState } from "react";
import { askAgainAfter, canLock, turnOffLock, turnOnLock, useAppLock } from "./appLock";

const WAITS = [
  { after: 0, label: "Every time" },
  { after: 1, label: "After 1 minute" },
  { after: 5, label: "After 5 minutes" },
  { after: 30, label: "After 30 minutes" },
];

export function AppLockDialog({ onClose }: { onClose: () => void }) {
  const lock = useAppLock();
  const [able, setAble] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    canLock().then(setAble);
  }, []);

  const change = async (on: boolean) => {
    setRefused(false);
    if (!on) return turnOffLock();
    setAsking(true);
    setRefused(!(await turnOnLock()));
    setAsking(false);
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>App lock</DialogTitle>
      <DialogContent>
        {able === false && !lock ? (
          <Alert severity="info">No fingerprint, face or PIN can be used here. Set a screen lock in the settings of this device, then open this again.</Alert>
        ) : refused ? (
          <Alert severity="warning">The lock is not on, because the device did not confirm that it is you. Try again.</Alert>
        ) : null}
        <Stack divider={<Divider />} sx={{ mt: 0.5 }}>
          <SettingChoice
            title="Ask before showing the books"
            text="With the fingerprint, face or PIN of this device."
            checked={!!lock}
            disabled={asking || (!lock && !able)}
            onChange={change}
          />
          {lock ? (
            <SettingRow title="Ask again" text="When the app was closed or in the background.">
              <TextField
                select
                size="small"
                value={lock.after}
                onChange={(event) => askAgainAfter(Number(event.target.value))}
                inputProps={{ "aria-label": "Ask again" }}
                sx={{ width: 168 }}
              >
                {WAITS.map(({ after, label }) => (
                  <MenuItem key={after} value={after}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
            </SettingRow>
          ) : null}
        </Stack>
        <Typography sx={{ mt: 1, fontSize: 12, color: "text.secondary" }}>
          For this device only. If it does not know you, your RNG Books password opens the app too.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
