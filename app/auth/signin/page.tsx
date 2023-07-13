"use client";

import useLogin from "@/aapi/auth/useLogin";
import { UserLoginSchema } from "@/aapi/user";
import { useCreateRNGForm, useRNGForm } from "@/rng-form";
import { APIFormErrorHandler } from "@/schema-utils";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import {
  Avatar,
  Container,
  Grid,
  Link,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import NextLink from "next/link";

const LoginPage = () => {
  const login = useLogin();
  const formProps = useCreateRNGForm(UserLoginSchema, {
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
      {
        name: "helper",
        type: "jsx",
        children: (
          <>
            <Grid container>
              <Grid item xs>
                {/* <Link
                  component={NextLink}
                  href={"/auth/signup"}
                  variant="body2"
                >
                  Forgot password?
                </Link> */}
              </Grid>
              <Grid item>
                <Link
                  component={NextLink}
                  href={"/auth/signup"}
                  variant="body2"
                >
                  Don&apos;t have an account? Sign Up
                </Link>
              </Grid>
            </Grid>
          </>
        ),
      },
    ],
  });

  const { content } = useRNGForm(formProps);

  return (
    <Container component="main" maxWidth="xs">
      <Paper sx={{ mt: 8, p: 2 }} elevation={5}>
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

export default LoginPage;
