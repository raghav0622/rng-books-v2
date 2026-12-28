"use client";

import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";

/** Before a window goes away with what was typed in it. */
export function AskToClose({ onClose, onStay }: { onClose: () => void; onStay: () => void }) {
  return (
    <Dialog open onClose={onStay} fullWidth maxWidth="xs">
      <DialogTitle>Close without saving?</DialogTitle>
      <DialogContent sx={{ color: "text.secondary", fontSize: 14.5 }}>What you typed is lost then.</DialogContent>
      <DialogActions>
        <Button color="error" onClick={onClose}>
          Close
        </Button>
        <Button variant="contained" autoFocus onClick={onStay}>
          Keep typing
        </Button>
      </DialogActions>
    </Dialog>
  );
}
