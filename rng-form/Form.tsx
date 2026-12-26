"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Close as CloseIcon } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Tooltip,
  LinearProgress,
  Stack,
  Theme,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import * as React from "react";
import { useEffect } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { z } from "zod";
import { FormStateProvider } from "./FormStateContext";
import { RNGFormItem, renderFormItem } from "./renderer";
import { OnSubmitResult, RNGFormProps } from "./types";
/* eslint-disable react-hooks/exhaustive-deps */
import { APIFormErrorHandler } from "@/schema-utils";
import { useState } from "react";

const DialogWrapper: React.FC<
  React.PropsWithChildren & {
    modal: boolean;
    modalOpen: boolean;
    handleClose: () => void;
  } & Pick<RNGFormProps<any>, "meta">
> = ({ children, modal, modalOpen, handleClose, meta }) =>
  modal ? (
    <Dialog open={modalOpen} onClose={handleClose} fullWidth maxWidth="sm">
      {meta?.formTitle && (
        <DialogTitle position={"relative"}>
          {meta?.formTitle}

          <Tooltip title="Close">
          <IconButton aria-label="Close"
            sx={(theme: Theme) => ({
              right: theme.spacing(2),
              position: "absolute",
            })}
            onClick={handleClose}
          >
            <CloseIcon />
          </IconButton>
          </Tooltip>
        </DialogTitle>
      )}

      <DialogContent>
        {meta?.formDescription && (
          <DialogContentText>{meta?.formDescription}</DialogContentText>
        )}
        {children}
      </DialogContent>
    </Dialog>
  ) : (
    <>{children}</>
  );

export type RNGUseModalForm = {
  open: () => void;
  content: React.ReactNode;
};

export function useRNGForm<Schema extends z.ZodTypeAny>({
  schema,
  initialValues,
  modal,
  children,
  name,
  meta,
  ui,
  uiSchema,
  onChange,
  onSubmit,
  sx,
}: RNGFormProps<Schema>): RNGUseModalForm {
  const [modalOpen, setModalOpen] = useState(false);
  const handleClickOpen = () => {
    setModalOpen(true);
  };

  const handleClose = () => {
    reset(initialValues);
    setModalOpen(false);
  };

  const ctx = useForm<z.infer<Schema>>({
    mode: "onSubmit",
    resolver: zodResolver(schema),
    defaultValues: initialValues,
  });

  const {
    clearErrors,
    setError,
    formState: { errors, submitCount, isSubmitSuccessful },
    reset,
  } = ctx;

  const watchingValues = ctx.watch();

  useEffect(() => {
    void (async function () {
      if (onChange && watchingValues) {
        await onChange(watchingValues);
      }
    })();
  }, [watchingValues, onChange]);

  useEffect(() => {
    if (isSubmitSuccessful) {
      clearErrors();
      reset(initialValues);
    }
  }, [submitCount, isSubmitSuccessful]);

  return {
    open: () => {
      handleClickOpen();
    },
    content: (
      <>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          {children !== undefined && children(handleClickOpen)}
          <DialogWrapper
            handleClose={handleClose}
            modal={modal || false}
            modalOpen={modalOpen}
            meta={meta}
          >
            <FormStateProvider
              value={{
                formVisible: true,
              }}
            >
              <FormProvider {...ctx}>
                <Box
                  mt={modal ? 2 : 0}
                  sx={sx}
                  component={"form"}
                  noValidate
                  autoComplete="off"
                  onSubmit={ctx.handleSubmit(async (values) => {
                    clearErrors();

                    if (onSubmit) {
                      const result: OnSubmitResult = await APIFormErrorHandler(
                        async () => {
                          // Errors a form returns (not only ones it throws) must show.
                          const outcome = await onSubmit(values);
                          return outcome && outcome.errors
                            ? outcome
                            : { errors: false };
                        }
                      );

                      if (result.errors !== false) {
                        result.errors.forEach((item, index) => {
                          setError((item.path || `custom-${index}`) as never, {
                            type: "string",
                            message: item.message,
                          });
                        });
                      } else {
                        handleClose();
                      }
                    }
                  })}
                >
                  <Stack spacing={2} sx={{ position: "relative" }}>
                    {!modal && meta?.formTitle && (
                      <Stack spacing={0}>
                        <Typography variant="h6" align="center">
                          {meta.formTitle}
                        </Typography>
                        {meta?.formDescription && (
                          <Typography variant="body2" align="center">
                            {meta.formDescription}
                          </Typography>
                        )}
                      </Stack>
                    )}
                    {ctx.formState.isSubmitting && <LinearProgress />}

                    {Object.keys(errors).filter((item) =>
                      item.startsWith("custom")
                    ).length > 0 && (
                      <Alert severity="error">
                        <Stack>
                          {Object.keys(errors)
                            .filter((item) => item.startsWith("custom"))
                            .map((item) => {
                              const fieldError = (
                                errors as Record<
                                  string,
                                  { message?: string } | undefined
                                >
                              )[item];

                              return (
                                <Typography
                                  variant="body1"
                                  key={name + "error" + item}
                                >
                                  {fieldError?.message}
                                </Typography>
                              );
                            })}
                        </Stack>
                      </Alert>
                    )}

                    {/* In a box: right in the Stack the grid would lose its negative margin, and stand in from the title. */}
                    <Box>
                      <Grid container spacing={2}>
                        {uiSchema.map((formItem: RNGFormItem<Schema>, index) => {
                          return renderFormItem<Schema>(
                            formItem,
                            `${name}.${formItem.name}`
                          );
                        })}
                        <Grid xs={12}>
                          <Stack
                            direction={"row"}
                            spacing={2}
                            justifyContent={"flex-end"}
                          >
                            {ui?.resetButton ? (
                              <>
                                <Button
                                  {...ui?.resetsButtonProps}
                                  type="reset"
                                  disabled={
                                    ctx.formState.isSubmitting ||
                                    ui?.resetsButtonProps?.disabled
                                  }
                                  onClick={() => reset(initialValues)}
                                >
                                  {ui?.resetText || "Reset"}
                                </Button>
                              </>
                            ) : null}
                            <Button
                              variant="contained"
                              fullWidth={modal}
                              sx={{ minHeight: { xs: 44, sm: 0 } }}
                              {...ui?.submitButtonProps}
                              type="submit"
                              disabled={
                                ctx.formState.isSubmitting ||
                                ui?.submitButtonProps?.disabled
                              }
                              startIcon={
                                ctx.formState.isSubmitting ? (
                                  <CircularProgress color="inherit" size={18} />
                                ) : (
                                  ui?.submitButtonProps?.startIcon
                                )
                              }
                            >
                              {ctx.formState.isSubmitting
                                ? "In progress…"
                                : ui?.submitText || "Save"}
                            </Button>
                          </Stack>
                        </Grid>
                      </Grid>
                    </Box>
                  </Stack>
                </Box>
              </FormProvider>
            </FormStateProvider>
          </DialogWrapper>
        </LocalizationProvider>
      </>
    ),
  };
}

export default useRNGForm;
