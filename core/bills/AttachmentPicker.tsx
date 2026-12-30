"use client";

import { AttachFile, Close, PhotoCameraOutlined, PictureAsPdfOutlined } from "@mui/icons-material";
import { Button, ButtonProps, useMediaQuery } from "@mui/material";
import { Box, ButtonBase, Dialog, IconButton, Stack } from "@/components/ui";
import { ReactNode, useEffect, useRef, useState } from "react";
import { useHasMouse } from "../keyboard/hasKeyboard";
import { tokens } from "../theme/theme";
import type { PickedFile } from "./shrinkImage";

/** Opens the camera of a phone or the list of files; `inputs` has to stand somewhere in the form. */
export function useFilePick(onPick: (files: File[]) => void) {
  const touch = useMediaQuery("(pointer: coarse)", { noSsr: true });
  // A laptop that says it is a tablet would only open its files with it.
  const mouse = useHasMouse();
  const file = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const input = {
    type: "file",
    hidden: true,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const picked = Array.from(event.target.files ?? []);
      event.target.value = "";
      if (picked.length) onPick(picked);
    },
  };
  return {
    /** Null where there is no camera to take a photo with. */
    photo: touch && !mouse ? () => camera.current?.click() : null,
    file: () => file.current?.click(),
    inputs: (
      <>
        <input {...input} ref={camera} accept="image/*" capture="environment" />
        <input {...input} ref={file} accept="image/*,application/pdf" multiple />
      </>
    ),
  };
}

/** "Add attachment", and on a phone "Take photo" beside it, which opens the camera. */
export function AttachmentButtons({
  onPick,
  disabled,
  icon = <AttachFile />,
  label = "Add attachment",
  ...button
}: {
  onPick: (files: File[]) => void;
  disabled?: boolean;
  icon?: ReactNode;
  label?: string;
} & Pick<ButtonProps, "variant" | "size" | "sx">) {
  const { photo, file, inputs } = useFilePick(onPick);
  return (
    <>
      {photo ? (
        // Two buttons, one of them leads.
        <Button {...button} variant={button.variant === "contained" ? "outlined" : button.variant} disabled={disabled} startIcon={<PhotoCameraOutlined />} onClick={photo}>
          Take photo
        </Button>
      ) : null}
      <Button {...button} disabled={disabled} startIcon={icon} onClick={file}>
        {label}
      </Button>
      {inputs}
    </>
  );
}

const ON_PHOTO = { bgcolor: "rgba(51,43,33,.72)", color: "#fff", "&:hover": { bgcolor: tokens.earth } };

function Thumb({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [large, setLarge] = useState(false);
  const photo = file.type.startsWith("image/");
  useEffect(() => {
    if (!photo) return;
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file, photo]);
  return (
    <Box
      title={file.name}
      sx={{ position: "relative", width: 64, height: 64, flexShrink: 0, borderRadius: "14px", bgcolor: tokens.soft, color: "text.secondary", display: "grid", placeItems: "center", overflow: "hidden" }}
    >
      {photo && url ? (
        <ButtonBase aria-label={`Show ${file.name}`} onClick={() => setLarge(true)} sx={{ width: "100%", height: "100%" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </ButtonBase>
      ) : photo ? null : (
        <PictureAsPdfOutlined />
      )}
      <IconButton
        aria-label={`Remove ${file.name}`}
        onClick={onRemove}
        sx={{ ...ON_PHOTO, position: "absolute", top: 0, right: 0, width: 28, height: 28, borderRadius: "0 0 0 10px", "& svg": { fontSize: 17 } }}
      >
        <Close />
      </IconButton>
      {large && url ? (
        <Dialog open onClose={() => setLarge(false)} fullWidth maxWidth="md" PaperProps={{ "aria-label": file.name }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={file.name} style={{ display: "block", maxWidth: "100%", maxHeight: "calc(100dvh - 32px)", margin: "auto", objectFit: "contain" }} />
          <IconButton aria-label="Close photo" onClick={() => setLarge(false)} sx={{ ...ON_PHOTO, position: "absolute", top: 8, right: 8, width: 44, height: 44 }}>
            <Close />
          </IconButton>
        </Dialog>
      ) : null}
    </Box>
  );
}

/** What was picked; a tap on a photo shows it large, to read the amount from it. */
export function AttachmentThumbs({ files, onRemove }: { files: PickedFile[]; onRemove: (id: string) => void }) {
  if (!files.length) return null;
  return (
    <Stack direction="row" flexWrap="wrap" gap={1}>
      {files.map((item) => (
        <Thumb key={item.id} file={item.file} onRemove={() => onRemove(item.id)} />
      ))}
    </Stack>
  );
}
