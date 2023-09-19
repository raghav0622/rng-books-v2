"use client";

import { UserLoginSchema, useLogin } from "@/core/api";
import { useRNGForm } from "@/rng-form";
import { APIFormErrorHandler } from "@/schema-utils";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import TabContext from "@mui/lab/TabContext";
import TabPanel from "@mui/lab/TabPanel";
import {
  Avatar,
  Button,
  Container,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useState } from "react";

import { CreateUserSchema, useSignUp } from "@/core/api";

const useTab = () => {
  const [value, setValue] = useState<"Signin" | "Signup">("Signin");
  return { value, setValue };
};

export const SignUpTab = () => {
  const { mutate } = useSignUp();
  const { content } = useRNGForm({
    schema: CreateUserSchema,
    name: "signup-form",
    initialValues: { name: undefined, email: undefined, password: undefined },
    ui: {
      submitButtonProps: {
        fullWidth: true,
        color: "primary",
        variant: "contained",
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

  return (
    <Container maxWidth="xs">
      <Paper sx={{ mt: 2, p: 2 }} elevation={5}>
        <Stack spacing={3} alignItems="center">
          <Stack alignItems={"center"} direction={"row"} spacing={1}>
            <Avatar sx={{ bgcolor: "primary.main" }}>
              <LockOutlinedIcon />
            </Avatar>
            <Typography component="h1" variant="h5">
              Sign Up
            </Typography>
          </Stack>
          {content}
        </Stack>
      </Paper>
    </Container>
  );
};

export const LoginTab = () => {
  const login = useLogin();
  const { content } = useRNGForm({
    schema: UserLoginSchema,
    name: "login-form",
    initialValues: { email: undefined, password: undefined },
    ui: {
      submitButtonProps: {
        fullWidth: true,
        color: "primary",
        variant: "contained",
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

  return (
    <Container maxWidth="xs">
      <Paper sx={{ mt: 2, p: 2 }} elevation={5}>
        <Stack spacing={3} alignItems="center">
          <Stack alignItems={"center"} direction={"row"} spacing={1}>
            <Avatar sx={{ bgcolor: "primary.main" }}>
              <LockOutlinedIcon />
            </Avatar>
            <Typography component="h1" variant="h5">
              Sign in
            </Typography>
          </Stack>
          {content}
        </Stack>
      </Paper>
    </Container>
  );
};

export default function LoginPage() {
  const { value: tab, setValue: setTab } = useTab();
  return (
    <TabContext value={tab}>
      <Container maxWidth="xl" sx={{ mt: 2 }}>
        <Stack
          mt={4}
          direction="row"
          alignItems="center"
          justifyContent="center"
        >
          <Button
            onClick={() => {
              if (tab === "Signin") {
                setTab("Signup");
              } else {
                setTab("Signin");
              }
            }}
            sx={{ margin: "0 auto" }}
          >
            {tab === "Signin" ? (
              <>Don&apos;t have an account? Sign Up</>
            ) : (
              <>Already have a account? Login</>
            )}
          </Button>
        </Stack>

        <TabPanel value="Signin">
          <LoginTab />
        </TabPanel>
        <TabPanel value="Signup">
          <SignUpTab />
        </TabPanel>
      </Container>
    </TabContext>
  );
}
