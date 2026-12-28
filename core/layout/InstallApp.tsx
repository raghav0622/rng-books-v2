"use client";

import { InstallMobileOutlined } from "@mui/icons-material";
import {
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  ListItemIcon,
  MenuItem,
} from "@mui/material";
import { Dialog, Stack, Typography } from "@/components/ui";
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
`;

export const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIos = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

/** The browser's offer to install, while it stands. */
function useInstallOffer() {
  const [offer, setOffer] = useState<InstallPrompt | null>(() => window.__rngInstall ?? null);
  useEffect(() => {
    const update = () => setOffer(window.__rngInstall ?? null);
    window.addEventListener("rng-install", update);
    return () => window.removeEventListener("rng-install", update);
  }, []);
  return offer;
}

const LATER = "rng-books:install-later";

/** One line on the companies page while the app is not installed; "Not now" hides it for good. */
export function InstallBar() {
  const offer = useInstallOffer();
  const [hidden, setHidden] = useState(() => {
    try {
      return !!localStorage.getItem(LATER);
    } catch {
      return true;
    }
  });
  if (hidden || isInstalled() || (!offer && !isIos())) return null;
  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(LATER, "1");
    } catch {}
  };
  return (
    <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ px: 1.5, py: 0.75, mb: 1.25, border: 1, borderColor: "divider", borderRadius: "10px", bgcolor: "background.paper" }}>
      <InstallMobileOutlined fontSize="small" sx={{ color: "text.secondary" }} />
      <Typography sx={{ flex: "1 1 240px", fontSize: 13.5, fontWeight: 500 }}>
        {offer ? "Install RNG Books: opens in its own window, also without internet." : "Add RNG Books to your Home Screen: tap Share, then Add to Home Screen."}
      </Typography>
      <Button size="small" color="inherit" onClick={hide} sx={{ ml: "auto" }}>
        Not now
      </Button>
      {offer ? (
        <Button
          size="small"
          variant="contained"
          onClick={() => {
            window.__rngInstall = null;
            window.dispatchEvent(new Event("rng-install"));
            void offer.prompt();
          }}
        >
          Install
        </Button>
      ) : null}
    </Stack>
  );
}

/** "Install app" in the account menu. Hidden when already installed. */
export function InstallMenuItem({ onDone }: { onDone: () => void }) {
  const offer = useInstallOffer();
  const [help, setHelp] = useState(false);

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
