"use client";

import { useFYWatch } from "@/core";
import { serializeFyForWorker } from "@/core/report-pdf/serializeFy";
import { Download } from "@mui/icons-material";
import {
  Alert,
  Backdrop,
  LinearProgress,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import FileSaver from "file-saver";
import { useEffect, useRef, useState } from "react";
import { ShortcutButton } from "./ShortcutButton";

type WorkerProgressMessage = {
  type: "progress";
  value: number;
  label: string;
};

type WorkerDoneMessage = {
  type: "done";
  buffer: ArrayBuffer;
  fileName: string;
};

type WorkerErrorMessage = {
  type: "error";
  message: string;
};

type WorkerMessage =
  | WorkerProgressMessage
  | WorkerDoneMessage
  | WorkerErrorMessage;

function notifyReady(fileName: string) {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return;
  }
  const body = `${fileName} is ready.`;
  if (Notification.permission === "granted") {
    new Notification("RNG Books", { body });
    return;
  }
  if (Notification.permission !== "denied") {
    Notification.requestPermission().then((permission) => {
      if (permission === "granted") {
        new Notification("RNG Books", { body });
      }
    });
  }
}

export const DownloadReport = () => {
  const fy = useFYWatch();
  const workerRef = useRef<Worker | null>(null);
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState("Preparing the statement...");
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const startDownload = () => {
    if (open) {
      return;
    }

    setOpen(true);
    setError(null);
    setProgress(0.04);
    setLabel("Starting PDF worker...");

    workerRef.current?.terminate();
    const worker = new Worker(
      new URL("../core/report-pdf/pdfReport.worker.ts", import.meta.url)
    );
    workerRef.current = worker;

    const fileName = `Report ${fy.company.name} - ${fy.name} - as on ${new Date().toString()}.pdf`;

    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === "progress") {
        setProgress(message.value);
        setLabel(message.label);
        return;
      }
      if (message.type === "done") {
        const blob = new Blob([message.buffer], { type: "application/pdf" });
        FileSaver.saveAs(blob, message.fileName);
        setProgress(1);
        setLabel("Download ready");
        setOpen(false);
        setToast("Report downloaded.");
        notifyReady(message.fileName);
        worker.terminate();
        workerRef.current = null;
        return;
      }
      setError(message.message);
      setOpen(false);
      setToast(message.message);
      worker.terminate();
      workerRef.current = null;
    };

    worker.onerror = () => {
      setError("The PDF worker failed.");
      setOpen(false);
      setToast("The PDF worker failed.");
      worker.terminate();
      workerRef.current = null;
    };

    worker.postMessage({
      fyJson: serializeFyForWorker(fy),
      fileName,
    });
  };

  return (
    <>
      <ShortcutButton
        size="small"
        title="Download PDF report"
        color="primary"
        variant="outlined"
        shortcut={"SHIFT+P"}
        onClick={startDownload}
        startIcon={<Download />}
      >
        Download PDF
      </ShortcutButton>

      <Backdrop
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          color: "#fff",
        }}
        open={open}
      >
        <Stack
          alignItems="stretch"
          spacing={2}
          sx={{
            width: "min(420px, calc(100vw - 48px))",
            bgcolor: "rgba(15, 23, 32, 0.92)",
            borderRadius: 2,
            px: 3,
            py: 2.5,
          }}
        >
          <Typography variant="h6">{label}</Typography>
          <LinearProgress
            variant="determinate"
            value={Math.round(progress * 100)}
            sx={{ height: 8, borderRadius: 999 }}
          />
          <Typography variant="body2" color="grey.300">
            {Math.round(progress * 100)}% · running in a background worker
          </Typography>
        </Stack>
      </Backdrop>

      <Snackbar
        open={!!toast}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setToast(null)}
          severity={error ? "error" : "success"}
          variant="filled"
          sx={{ width: "100%" }}
        >
          {toast}
        </Alert>
      </Snackbar>
    </>
  );
};
