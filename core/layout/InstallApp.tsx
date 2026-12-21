"use client";

import { InstallMobileOutlined } from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  ListItemIcon,
  MenuItem,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt: () => Promise<unknown> };

declare global {
  interface Window {
    __rngInstall?: InstallPrompt | null;
  }
}

/**
 * The browser offers the install once, often before React starts, so a small
 * script in the page head keeps the offer for the menu item below.
 */
export const INSTALL_SCRIPT = `
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__rngInstall=e;window.dispatchEvent(new Event("rng-install"))});
window.addEventListener("appinstalled",function(){window.__rngInstall=null;window.dispatchEvent(new Event("rng-install"))});
if("serviceWorker" in navigator&&location.hostname!=="localhost"){window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})}
`;

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

/** "Install app" in the account menu. Hidden when already installed. */
export function InstallMenuItem({ onDone }: { onDone: () => void }) {
  const [offer, setOffer] = useState<InstallPrompt | null>(() => window.__rngInstall ?? null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const update = () => setOffer(window.__rngInstall ?? null);
    window.addEventListener("rng-install", update);
    return () => window.removeEventListener("rng-install", update);
  }, []);

  if (isInstalled()) {
    return null;
  }

  const install = async () => {
    if (!offer) {
      setHelp(true);
      return;
    }
    window.__rngInstall = null;
    onDone();
    await offer.prompt();
  };

  return (
    <>
      <MenuItem onClick={install}>
        <ListItemIcon>
          <InstallMobileOutlined fontSize="small" />
        </ListItemIcon>
        Install app
      </MenuItem>
      <Dialog
        open={help}
        onClose={() => {
          setHelp(false);
          onDone();
        }}
        maxWidth="xs"
      >
        <DialogTitle>Put RNG Books on your home screen</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            {isIos()
              ? "Open this page in Safari, tap Share, then choose Add to Home Screen."
              : "Open your browser's menu (⋮) and choose Install app or Add to Home screen."}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            variant="contained"
            onClick={() => {
              setHelp(false);
              onDone();
            }}
          >
            OK
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
