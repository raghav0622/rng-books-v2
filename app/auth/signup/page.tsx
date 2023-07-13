"use client";

import useSignUp from "@/aapi/auth/useSignup";
import { CreateUserSchema } from "@/aapi/user";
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

const SignUpPage = () => {
  const { mutate } = useSignUp();
  const formProps = useCreateRNGForm(CreateUserSchema, {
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
                  href={"/auth/signin"}
                  variant="body2"
                >
                  Already have a account? Login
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
              Sign Up
            </Typography>
          </Stack>
          {content}
        </Stack>
      </Paper>
    </Container>
  );
};

export default SignUpPage;
