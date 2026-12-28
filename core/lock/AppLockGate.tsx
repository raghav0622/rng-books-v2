"use client";

import { APIError } from "@/rng-resource";
import { Fingerprint } from "@mui/icons-material";
import { Alert, Button, GlobalStyles, Modal, TextField } from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import { FormEvent, PropsWithChildren, useCallback, useEffect, useRef, useState } from "react";
import { useCheckPassword, usePasswordReset } from "../auth/_api";
import { useCurrentUserStrict } from "../auth/_context";
import { BrandMark } from "../layout/BrandMark";
import { comeBack, leave, openLock, otherWindow, stillInUse, unlock, useAppLock } from "./appLock";

/** Above every window and note of the app. */
const ON_TOP = 2000;
/** Printing, copying the whole page or finding a word on it must not show the books either. */
const hideTheRest = <GlobalStyles styles={{ "body > :not(#app-lock)": { visibility: "hidden !important" } }} />;
const messageOf = (error: unknown) => (error instanceof APIError ? error.message : "That did not work. Try again.");

/** For when the finger is not read: the password of the account, checked online. */
function PasswordForm({ onBack }: { onBack: () => void }) {
  const { email } = useCurrentUserStrict();
  const checkPassword = useCheckPassword();
  const sendReset = usePasswordReset();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setNote(null);
    try {
      await job();
    } catch (error) {
      setNote({ ok: false, text: messageOf(error) });
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!password || busy) return;
    void run(async () => {
      await checkPassword(password);
      openLock();
    });
  };

  return (
    <Stack component="form" noValidate onSubmit={submit} gap={1.25} sx={{ width: "100%" }}>
      {note ? <Alert severity={note.ok ? "success" : "error"}>{note.text}</Alert> : null}
      <TextField
        autoFocus
        fullWidth
        type="password"
        label="RNG Books password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        // A browser that fills in a saved password would open the lock for anyone.
        autoComplete="one-time-code"
      />
      <Button type="submit" variant="contained" size="large" disabled={busy || !password}>
        Unlock
      </Button>
      <Stack direction="row" justifyContent="space-between">
        <Button onClick={onBack}>Back</Button>
        <Button
          disabled={busy}
          onClick={() =>
            run(async () => {
              await sendReset(email);
              setNote({ ok: true, text: "A link to set a new password is on its way to your email." });
            })
          }
        >
          Forgot password?
        </Button>
      </Stack>
    </Stack>
  );
}

function LockScreen({ byHand }: { byHand: boolean }) {
  const [withPassword, setWithPassword] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Numbers the questions; 0 while none is open. */
  const open = useRef(0);
  const last = useRef(0);

  const ask = useCallback(async (byItself: boolean) => {
    const turn = (open.current = ++last.current);
    setFailed(false);
    const right = await unlock();
    if (open.current !== turn) return;
    open.current = 0;
    // Some browsers only ask after a tap: nothing went wrong then.
    if (!right && !byItself) setFailed(true);
  }, []);

  // Asks once each time the app comes on the screen, so Cancel stays cancelled.
  const due = useRef(!byHand);
  useEffect(() => {
    const look = () => {
      // The device's own window may hide the page while it asks.
      if (document.hidden) due.current ||= !open.current;
      else if (due.current && document.hasFocus()) {
        due.current = false;
        void ask(true);
      }
    };
    look();
    document.addEventListener("visibilitychange", look);
    window.addEventListener("focus", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
    };
  }, [ask]);

  // The shortcuts of the page behind must not run.
  const keepKeys = useCallback((node: HTMLElement | null) => node?.addEventListener("keydown", (event) => event.stopPropagation()), []);

  return (
    <Modal open hideBackdrop id="app-lock" sx={{ zIndex: ON_TOP }}>
      <Box ref={keepKeys} role="dialog" aria-modal aria-labelledby="app-lock-title" tabIndex={-1} sx={{ position: "absolute", inset: 0, bgcolor: "background.default", outline: 0 }}>
        <Stack
          alignItems="center"
          justifyContent="center"
          gap={1.5}
          sx={{ position: "relative", top: "var(--seen-top, 0px)", height: "var(--seen-height, 100%)", maxWidth: 340, mx: "auto", px: 2 }}
        >
          {hideTheRest}
          <BrandMark size={56} />
          <Typography id="app-lock-title" component="h1" sx={{ mb: 1, fontSize: 20, fontWeight: 700, letterSpacing: "-0.015em" }}>
            RNG Books is locked
          </Typography>
          {withPassword ? (
            <PasswordForm onBack={() => setWithPassword(false)} />
          ) : (
            <>
              {failed ? (
                <Alert severity="warning" sx={{ width: "100%" }}>
                  Not unlocked. Try again, or use your password.
                </Alert>
              ) : null}
              <Button autoFocus fullWidth variant="contained" size="large" startIcon={<Fingerprint />} onClick={() => void ask(false)}>
                Unlock
              </Button>
              <Button
                onClick={() => {
                  setFailed(false);
                  setWithPassword(true);
                }}
              >
                Use password
              </Button>
            </>
          )}
        </Stack>
      </Box>
    </Modal>
  );
}

/** Around everything a signed-in person sees. The books load behind it, so they are there once it opens. */
export function AppLockGate({ children }: PropsWithChildren) {
  const lock = useAppLock();
  const on = !!lock;

  useEffect(() => {
    window.addEventListener("storage", otherWindow);
    return () => window.removeEventListener("storage", otherWindow);
  }, []);
  useEffect(() => {
    if (!on) return;
    const look = () => (document.hidden ? leave() : comeBack());
    const tick = () => (document.hidden ? leave() : stillInUse());
    tick();
    const timer = window.setInterval(() => document.hidden || stillInUse(), 20_000);
    document.addEventListener("visibilitychange", look);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", comeBack);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", comeBack);
    };
  }, [on]);

  return (
    <>
      {children}
      {lock?.covered ? (
        <Box aria-hidden sx={{ position: "fixed", inset: 0, zIndex: ON_TOP, bgcolor: "background.default", display: "grid", placeItems: "center" }}>
          <BrandMark size={56} />
        </Box>
      ) : null}
      {lock?.locked ? <LockScreen byHand={lock.byHand} /> : null}
    </>
  );
}
