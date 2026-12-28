"use client";

import { AttachFile, Close, PhotoCameraOutlined, PictureAsPdfOutlined } from "@mui/icons-material";
import { Button, ButtonProps, useMediaQuery } from "@mui/material";
import { Box, ButtonBase, Dialog, IconButton, Stack } from "@/components/ui";
import { ReactNode, useEffect, useRef, useState } from "react";
import { MAX_BILLS, PickedFile } from "./shrinkImage";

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
  const touch = useMediaQuery("(pointer: coarse)", { noSsr: true });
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
  return (
    <>
      {touch ? (
        // Two buttons, one of them leads.
        <Button {...button} variant={button.variant === "contained" ? "outlined" : button.variant} disabled={disabled} startIcon={<PhotoCameraOutlined />} onClick={() => camera.current?.click()}>
          Take photo
        </Button>
      ) : null}
      <Button {...button} disabled={disabled} startIcon={icon} onClick={() => file.current?.click()}>
        {label}
      </Button>
      <input {...input} ref={camera} accept="image/*" capture="environment" />
      <input {...input} ref={file} accept="image/*,application/pdf" multiple />
    </>
  );
}

const ON_PHOTO = { bgcolor: "rgba(51,43,33,.72)", color: "#fff", "&:hover": { bgcolor: "#332B21" } };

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
      sx={{ position: "relative", width: 64, height: 64, flexShrink: 0, borderRadius: 2.5, border: 1, borderColor: "divider", bgcolor: "#F5F3EF", color: "text.secondary", display: "grid", placeItems: "center", overflow: "hidden" }}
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
        <Dialog open onClose={() => setLarge(false)} maxWidth="md" PaperProps={{ "aria-label": file.name }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={file.name} style={{ display: "block", maxWidth: "100%", maxHeight: "calc(100dvh - 64px)", margin: "auto", objectFit: "contain" }} />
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

/** Photos and PDFs picked for an entry that is not saved yet. */
export function AttachmentPicker({
  files,
  hideFiles,
  onAdd,
  onRemove,
  disabled,
  buttonSx,
  hint,
}: {
  files: PickedFile[];
  /** They are shown elsewhere in the form. */
  hideFiles?: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
  buttonSx?: ButtonProps["sx"];
  /** Stands beside the button. */
  hint?: ReactNode;
}) {
  return (
    <Stack gap={1}>
      {hideFiles ? null : <AttachmentThumbs files={files} onRemove={onRemove} />}
      {files.length < MAX_BILLS ? (
        <Stack direction="row" alignItems="center" gap={1}>
          <AttachmentButtons onPick={onAdd} disabled={disabled} variant="outlined" size="small" sx={buttonSx} />
          {hint}
        </Stack>
      ) : null}
    </Stack>
  );
}
