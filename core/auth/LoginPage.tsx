"use client";

import { useRNGForm } from "@/rng-form";
import { APIFormErrorHandler } from "@/schema-utils";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import { Box, Button, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { useLogin, useSignUp } from "./_api";
import { CreateUserSchema, UserLoginSchema } from "./_schema";

const useTab = () => {
  const [value, setValue] = useState<"Signin" | "Signup">("Signin");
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
      },
      {
        name: "email",
        type: "text",
        label: "Email",
      },
      {
        name: "password",
        type: "password",
        label: "Password",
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
      },
      {
        name: "password",
        type: "password",
        label: "Password",
      },
    ],
  });

  return content;
};

export function LoginPage() {
  const { value: tab, setValue: setTab } = useTab();
  const signingUp = tab === "Signup";

  return (
    <Box
      sx={{
        minHeight: "100vh",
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
          color: "primary.contrastText",
          background:
            "linear-gradient(165deg, #1f3a5f 0%, #16304f 55%, #0f766e 140%)",
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <MenuBookOutlinedIcon />
          <Typography variant="h6">RNG Books</Typography>
        </Stack>
        <Stack spacing={2} maxWidth={440}>
          <Typography variant="h3" sx={{ fontWeight: 700, letterSpacing: -1 }}>
            Books that stay in balance.
          </Typography>
          <Typography sx={{ opacity: 0.86, fontSize: 18 }}>
            Companies, financial years, accounts, and ledgers in one quiet
            workspace.
          </Typography>
        </Stack>
        <Typography variant="body2" sx={{ opacity: 0.7 }}>
          Credit increases a balance. Debit reduces it.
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
            <MenuBookOutlinedIcon color="primary" />
            <Typography variant="h6">RNG Books</Typography>
          </Stack>
          <Typography variant="h4" gutterBottom>
            {signingUp ? "Create an account" : "Welcome back"}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            {signingUp
              ? "Use a password of at least 10 characters."
              : "Sign in to open your companies."}
          </Typography>

          {signingUp ? <SignUpTab /> : <LoginTab />}

          <Button
            onClick={() => setTab(signingUp ? "Signin" : "Signup")}
            sx={{ mt: 2, px: 0 }}
          >
            {signingUp
              ? "Already have an account? Sign in"
              : "Need an account? Sign up"}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}
