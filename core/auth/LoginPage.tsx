"use client";

import { useRNGForm } from "@/rng-form";
import { APIFormErrorHandler, ForgotPassword } from "@/schema-utils";
import { BrandMark } from "@/core/layout/BrandMark";
import { tokens } from "@/core/theme/theme";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { useLogin, usePasswordReset, useSignUp } from "./_api";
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
    <Box
      sx={{
        minHeight: "100dvh",
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "1.05fr 0.95fr" },
        bgcolor: "background.default",
      }}
    >
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "space-between",
          p: 6,
          color: "#27272A",
          background: tokens.inkGradient,
          position: "relative",
          overflow: "hidden",
          "&::before": {
            content: '""',
            position: "absolute",
            width: 520,
            height: 520,
            right: -160,
            top: -140,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,255,255,.7), transparent 65%)",
          },
          "&::after": {
            content: '""',
            position: "absolute",
            width: 420,
            height: 420,
            left: -140,
            bottom: -160,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,255,255,.5), transparent 65%)",
          },
          "& > *": { position: "relative", zIndex: 1 },
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <BrandMark size={40} />
          <Typography variant="h6" sx={{ fontWeight: 800 }}>RNG Books</Typography>
        </Stack>
        <Stack spacing={2} maxWidth={440}>
          <Typography variant="h3" sx={{ fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.05 }}>
            Books that stay{" "}
            <Box
              component="span"
              sx={{
                background: "linear-gradient(90deg, #52525B, #A1A1AA)",
                WebkitBackgroundClip: "text",
                color: "transparent",
              }}
            >
              in balance.
            </Box>
          </Typography>
          <Typography sx={{ opacity: 0.86, fontSize: 18 }}>
            Companies, financial years, accounts, and ledgers in one quiet
            workspace.
          </Typography>
        </Stack>
        <Typography variant="body2" sx={{ opacity: 0.7 }}>
          Dr and Cr the Indian way.{" "}
          <Box component="a" href="/docs" sx={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>
            Read how it works
          </Box>
        </Typography>
      </Box>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          px: 3,
          py: 6,
        }}
      >
        <Box sx={{ width: "100%", maxWidth: 420 }}>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ mb: 4, display: { md: "none" } }}
          >
            <BrandMark size={36} />
            <Typography variant="h6" sx={{ fontWeight: 800 }}>RNG Books</Typography>
          </Stack>
          <Typography variant="h4" gutterBottom sx={{ fontSize: { xs: "1.75rem", md: "2.1rem" } }}>
            {signingUp ? "Create an account" : forgot ? "Reset password" : "Welcome back"}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            {signingUp
              ? "Use a password of at least 10 characters."
              : forgot
                ? "We will email you a link to set a new password."
                : "Sign in to open your companies."}
          </Typography>

          {signingUp ? <SignUpTab /> : forgot ? <ForgotTab /> : <LoginTab />}

          <Stack direction="row" justifyContent="space-between" flexWrap="wrap" columnGap={2} sx={{ mt: 2 }}>
            <Button
              onClick={() => setTab(signingUp || forgot ? "Signin" : "Signup")}
              sx={{ px: 0 }}
            >
              {signingUp
                ? "Already have an account? Sign in"
                : forgot
                  ? "Back to sign in"
                  : "Need an account? Sign up"}
            </Button>
            {tab === "Signin" ? (
              <Button onClick={() => setTab("Forgot")} sx={{ px: 0 }}>
                Forgot password?
              </Button>
            ) : null}
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}
