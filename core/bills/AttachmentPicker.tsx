"use client";

import { AttachFile, Close, PhotoCameraOutlined, PictureAsPdfOutlined } from "@mui/icons-material";
import { Box, Button, ButtonProps, IconButton, Stack, useMediaQuery } from "@mui/material";
import { ReactNode, useEffect, useRef, useState } from "react";
import { MAX_BILLS } from "./_api";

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
        <Button {...button} disabled={disabled} startIcon={<PhotoCameraOutlined />} onClick={() => camera.current?.click()}>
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

function Thumb({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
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
      sx={{ position: "relative", width: 64, height: 64, flexShrink: 0, borderRadius: 2.5, border: 1, borderColor: "divider", bgcolor: "#F4F4F5", color: "text.secondary", display: "grid", placeItems: "center", overflow: "hidden" }}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        url ? <img src={url} alt={file.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : null
      ) : (
        <PictureAsPdfOutlined />
      )}
      <IconButton
        aria-label={`Remove ${file.name}`}
        onClick={onRemove}
        sx={{ position: "absolute", top: 0, right: 0, width: 28, height: 28, borderRadius: "0 0 0 10px", bgcolor: "rgba(39,39,42,.72)", color: "#fff", "&:hover": { bgcolor: "#27272A" }, "& svg": { fontSize: 17 } }}
      >
        <Close />
      </IconButton>
    </Box>
  );
}

/** Photos and PDFs picked for an entry that is not saved yet. */
export function AttachmentPicker({
  files,
  onAdd,
  onRemove,
  disabled,
  buttonSx,
}: {
  files: { id: string; file: File }[];
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
  buttonSx?: ButtonProps["sx"];
}) {
  return (
    <Stack gap={1}>
      {files.length ? (
        <Stack direction="row" flexWrap="wrap" gap={1}>
          {files.map((item) => (
            <Thumb key={item.id} file={item.file} onRemove={() => onRemove(item.id)} />
          ))}
        </Stack>
      ) : null}
      {files.length < MAX_BILLS ? (
        <Stack direction="row" gap={1}>
          <AttachmentButtons onPick={onAdd} disabled={disabled} variant="outlined" size="small" sx={buttonSx} />
        </Stack>
      ) : null}
    </Stack>
  );
}
