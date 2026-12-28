import { AddCircle, RemoveCircle } from "@mui/icons-material";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  TextFieldProps as MuiTextFieldProps,
  Paper,
} from "@mui/material";
import { IconButton, Stack, Tip } from "@/components/ui";

import { Coordinates } from "react-advanced-cropper";

import Grid from "@mui/material/Unstable_Grid2"; // Grid version 2
import Image from "next/image";
import { Dispatch, SetStateAction, useEffect, useRef, useState } from "react";
import { useController } from "react-hook-form";
import { getImageSize } from "react-image-size";
import { z } from "zod";
import { useRenderItemLogic } from "../helpers/useRenderItemLogic";
import { BaseItem } from "../types";

import { getBase64 } from "@/schema-utils";
import Modal from "@mui/material/Modal";
import * as React from "react";
import { Cropper } from "react-advanced-cropper";
import "react-advanced-cropper/dist/style.css";
import { v4 } from "uuid";

type CustomFile = {
  id: string;
  name: string;
  type: string;
  file?: File;
  base64: string;
};

export type ImageMultiUploadProps<Schema extends z.ZodTypeAny> =
  BaseItem<Schema> &
    Omit<MuiTextFieldProps, "name" | "label" | "description" | "type"> & {
      type: "images-multi";
    };

const ImagePreview: React.FC<{
  file: CustomFile;
  index: number;
  setFiles: Dispatch<SetStateAction<CustomFile[]>>;
}> = ({ index, file: orignalFile, setFiles }) => {
  const [file] = useState(orignalFile);
  const [view, setView] = useState<string | undefined>(orignalFile.base64);
  const [viewRatio, setViewRatio] = useState<number>(1);

  const [crop, setCrop] = useState<string | undefined>(orignalFile.base64);
  const [cropCoordinates, setCropCoordinates] = useState<Coordinates | null>({
    height: 125,
    width: 125,
    top: 125,
    left: 125,
  });

  const [orignalRatio, setOrignalRatio] = useState<number>(1);

  const resetChanges = () => {
    setCropCoordinates(null);
    setCrop(file.base64);
    setView(file.base64);
    setOpen(false);
  };

  const [open, setOpen] = React.useState(false);
  const handleOpen = () => setOpen(true);

  const handleClose = () => {
    setView(crop);
    setOpen(false);
  };

  const [result, setResult] = useState<CustomFile>(orignalFile);

  useEffect(() => {
    setFiles((prev) => {
      const res = [...prev];
      res.splice(index, 1, result);

      return res;
    });
  }, [result]);

  useEffect(() => {
    (async function () {
      if (!!orignalFile) {
        const size = await getImageSize(orignalFile.base64);
        const ratioRec = size.width / size.height;
        setOrignalRatio(ratioRec);
      }
    })();
  }, [orignalFile.base64]);

  useEffect(() => {
    (async function () {
      if (!!view) {
        const size = await getImageSize(view);
        const ratioRec = size.width / size.height;
        setViewRatio(ratioRec);

        setResult((prev) => ({ ...prev, base64: view, file: undefined }));
      }
    })();
  }, [view]);

  const removeFile = () => {
    setFiles((files) => files.filter((a) => a.id !== orignalFile.id));
  };

  if (!!view) {
    return (
      <Stack position="relative">
        <Image
          style={{ cursor: "pointer" }}
          src={view}
          alt={orignalFile.name}
          height={150 / viewRatio}
          width={150}
          onClick={handleOpen}
        />
        <Stack
          direction="row"
          position="absolute"
          bottom={0}
          width={"100%"}
          bgcolor={"rgba(255,255,255,0.5)"}
          p={1}
          gap={2}
          justifyContent={"flex-end"}
        >
          <Tip title="Remove file">
          <IconButton aria-label="Remove file"
            onClick={() => {
              removeFile();
            }}
            size="small"
          >
            <RemoveCircle color="error" fontSize="inherit" />
          </IconButton>
          </Tip>

          <Modal open={open} onClose={handleClose}>
            <Paper
              sx={{
                position: "absolute",
                top: "10%",
                left: "50%",
                transform: "translate(-50%, -10%)",
                p: 1,
                gap: 1,
                height: "100%",
                maxHeight: "90vh",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <Stack direction="row">
                <Button onClick={resetChanges}>Reset changes</Button>
                <Button onClick={handleClose}>Save Changes</Button>
              </Stack>
              <Cropper
                src={file.base64}
                style={{
                  width: "auto",
                  flex: "0 1 auto",
                  aspectRatio: orignalRatio,
                }}
                defaultCoordinates={cropCoordinates}
                setCoordinatesAlgorithm={(state, settings) => {
                  return {
                    ...state,
                    coordinates: cropCoordinates,
                  };
                }}
                onChange={(e) => {
                  const newImage = e.getCanvas()?.toDataURL();
                  if (!!newImage) {
                    setCropCoordinates(e.getCoordinates());
                    setCrop(newImage);
                  }
                }}
              />
            </Paper>
          </Modal>
        </Stack>
      </Stack>
    );
  }

  return null;
};

export function ImageMultiUplaod<Schema extends z.ZodTypeAny>({
  name,
  label,
  description,
  type,
  renderLogic,
  gridProps = { xs: 12 },
  required,
  autoFocus,
  ...rest
}: ImageMultiUploadProps<Schema>) {
  const [files, setFiles] = useState<CustomFile[]>([]);
  const hiddenFileInput = useRef<HTMLInputElement>(null);

  const addFiles = async (files: File[]) => {
    if (files.length > 0) {
      const newFiles = await Promise.all(
        files.map(async (f) => {
          const base64 = await getBase64(f);

          return {
            file: f,
            id: v4(),
            name: f.name,
            type: f.type,
            base64,
          } as CustomFile;
        })
      );

      setFiles((prev) => [...prev, ...newFiles]);
    }
  };

  const {
    field: { value, name: givenName, onChange, ref },
    fieldState: { error },
    formState: { isSubmitting, isSubmitSuccessful },
  } = useController({
    name,
  });
  const { render } = useRenderItemLogic<Schema>(
    name,
    renderLogic,
    onChange,
    autoFocus
  );
  useEffect(() => {
    onChange(files as never);
  }, [files]);

  useEffect(() => {
    setFiles(value);
  }, [isSubmitSuccessful]);
  if (!render) {
    return null;
  }

  return (
    <Grid {...gridProps}>
      <Card>
        <CardHeader
          title={label}
          subheader={
            description
              ? description(value)
              : Boolean(error?.message)
              ? error?.message
              : undefined
          }
          action={
            <>
              <Tip title={"Add Images / Docs"}>
                <IconButton
                  onClick={() => {
                    hiddenFileInput.current?.click();
                  }}
                >
                  <AddCircle />
                </IconButton>
              </Tip>
            </>
          }
        />

        <input
          type="file"
          name={givenName}
          multiple
          accept="image/*"
          ref={hiddenFileInput}
          style={{ display: "none" }}
          onChange={async (event) => {
            const f = event.target.files;
            if (!!f) {
              await addFiles(Array.from(f));
            }
          }}
        />
        {files.length > 0 ? (
          <CardContent>
            <Stack direction="row" gap={2} flexWrap={"wrap"}>
              {files.map((file, idx) => (
                <ImagePreview
                  index={idx}
                  setFiles={setFiles}
                  file={file}
                  key={"image-preview-" + file.id}
                />
              ))}
            </Stack>
          </CardContent>
        ) : null}
      </Card>
    </Grid>
  );
}
