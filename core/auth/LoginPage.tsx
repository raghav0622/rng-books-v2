"use client";

import { useRNGForm } from "@/rng-form";
import { APIFormErrorHandler, ForgotPassword } from "@/schema-utils";
import { BrandMark } from "@/core/layout/BrandMark";
import { heading, tokens } from "@/core/theme/theme";
import { Alert, Button } from "@mui/material";
import { Box, Stack, Typography } from "@/components/ui";
import { useState } from "react";
import { useLogin, usePasswordReset, useSignUp } from "./_api";
import { LedgerPage } from "./LedgerPage";
import { CreateUserSchema, UserLoginSchema } from "./_schema";

/** Phones open the email keyboard, without a capital letter first. */
const EMAIL = { inputMode: "email", autoCapitalize: "none", spellCheck: false } as const;

const useTab = () => {
  const [value, setValue] = useState<"Signin" | "Signup" | "Forgot">("Signin");
  return { value, setValue };
};

export const SignUpTab = () => {
  const { mutate } = useSignUp();
  const { content } = useRNGForm({
    schema: CreateUserSchema,
    name: "signup-form",
    initialValues: { name: "", email: "", password: "" },
    ui: {
      submitText: "Create account",
      submitButtonProps: {
        fullWidth: true,
        color: "primary",
        variant: "contained",
        size: "large",
      },
    },
    onSubmit: async (values) => {
      const data = await APIFormErrorHandler(async () => {
        await mutate(values);

        return {
          errors: false,
        };
      });

      return data;
    },

    uiSchema: [
      {
        name: "name",
        type: "text",
        label: "Name",
        autoFocus: true,
        autoComplete: "name",
        inputProps: { autoCapitalize: "words" },
      },
      {
        name: "email",
        type: "text",
        label: "Email",
        autoComplete: "email",
        inputProps: EMAIL,
      },
      {
        name: "password",
        type: "password",
        label: "Password",
        autoComplete: "new-password",
      },
    ],
  });

  return content;
};

export const LoginTab = () => {
  const login = useLogin();
  const { content } = useRNGForm({
    schema: UserLoginSchema,
    name: "login-form",
    initialValues: { email: "", password: "" },
    ui: {
      submitText: "Sign in",
      submitButtonProps: {
        fullWidth: true,
        color: "primary",
        variant: "contained",
        size: "large",
      },
    },

    onSubmit: async (values) => {
      const result = await APIFormErrorHandler(async () => {
        await login(values);

        return {
          errors: false,
        };
      });

      return result;
    },
    uiSchema: [
      {
        name: "email",
        type: "text",
        label: "Email",
        autoFocus: true,
        autoComplete: "username",
        inputProps: EMAIL,
      },
      {
        name: "password",
        type: "password",
        label: "Password",
        autoComplete: "current-password",
      },
    ],
  });

  return content;
};

export const ForgotTab = () => {
  const sendReset = usePasswordReset();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { content } = useRNGForm({
    schema: ForgotPassword,
    name: "forgot-password-form",
    initialValues: { email: "" },
    ui: {
      submitText: "Send reset link",
      submitButtonProps: {
        fullWidth: true,
        color: "primary",
        variant: "contained",
        size: "large",
      },
    },
    onSubmit: async ({ email }) => {
      setSentTo(null);
      await sendReset(email);
      setSentTo(email);
    },
    uiSchema: [
      { name: "email", type: "text", label: "Email", autoFocus: true, autoComplete: "email", inputProps: EMAIL },
    ],
  });

  return (
    <Stack spacing={2}>
      {sentTo ? (
        <Alert severity="success">
          If {sentTo} has an account, a reset link is on its way. Check the spam folder too.
        </Alert>
      ) : null}
      {content}
    </Stack>
  );
};

export function LoginPage() {
  const { value: tab, setValue: setTab } = useTab();
  const signingUp = tab === "Signup";
  const forgot = tab === "Forgot";

  return (
    <Box sx={{ minHeight: "100dvh", display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1.1fr) minmax(0, .9fr)" }, bgcolor: "background.paper" }}>
      <Box sx={{ display: { xs: "none", md: "flex" }, flexDirection: "column", justifyContent: "space-between", gap: 4, m: 1, mr: 0, px: { md: 4, lg: 6 }, py: 4, borderRadius: "28px", bgcolor: tokens.glow }}>
        <Brand size={40} />
        <Stack gap={3.5}>
          <Box>
            <Typography component="p" sx={{ ...heading, mb: 1.25, fontSize: { md: 44, lg: 54 }, lineHeight: 1 }}>
              Books that stay in balance.
            </Typography>
            <Typography sx={{ maxWidth: 440, fontSize: 17, color: tokens.inkSoft }}>
              Companies, financial years, accounts and ledgers, on every device you use.
            </Typography>
          </Box>
          <LedgerPage />
        </Stack>
        <Typography variant="body2" sx={{ color: tokens.inkSoft }}>
          Dr and Cr the Indian way.{" "}
          <Box component="a" href="/docs" sx={{ color: tokens.ink, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>
            Read how it works
          </Box>
        </Typography>
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", px: { xs: 2, sm: 3 }, py: { xs: 3, md: 6 } }}>
        <Box sx={{ width: "100%", maxWidth: 420, my: "auto" }}>
          <Box sx={{ display: { md: "none" }, mb: 4 }}>
            <Brand size={40} />
          </Box>
          <Typography component="h1" sx={{ ...heading, fontSize: { xs: 32, md: 36 } }}>
            {signingUp ? "Create an account" : forgot ? "Reset password" : "Welcome back"}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2.5 }}>
            {signingUp
              ? "Use a password of at least 10 characters."
              : forgot
                ? "We will email you a link to set a new password."
                : "Sign in to open your companies."}
          </Typography>

          {signingUp ? <SignUpTab /> : forgot ? <ForgotTab /> : <LoginTab />}

          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 1.25, "& > *": { flex: "1 1 auto", whiteSpace: "nowrap" } }}>
            <Button variant="outlined" onClick={() => setTab(signingUp || forgot ? "Signin" : "Signup")}>
              {signingUp ? "I have an account: sign in" : forgot ? "Back to sign in" : "Create an account"}
            </Button>
            {tab === "Signin" ? (
              <Button variant="outlined" onClick={() => setTab("Forgot")}>
                Forgot password?
              </Button>
            ) : null}
          </Stack>
        </Box>
        <Typography variant="body2" sx={{ display: { md: "none" }, mt: 3, color: "text.secondary" }}>
          Dr and Cr the Indian way.{" "}
          <Box component="a" href="/docs" sx={{ color: tokens.ink, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3 }}>
            Read how it works
          </Box>
        </Typography>
      </Box>
    </Box>
  );
}

function Brand({ size }: { size: number }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="center">
      <BrandMark size={size} />
      <Typography sx={{ fontWeight: 700, fontSize: 20, letterSpacing: "-0.01em" }}>RNG Books</Typography>
    </Stack>
  );
}
