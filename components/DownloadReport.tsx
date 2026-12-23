"use client";

import { notifyIfAway } from "@/core/pwa/notify";
import { useFYWatch } from "@/core";
import { useYearContext } from "@/core/year";
import { serializeFyForWorker } from "@/core/report-pdf/serializeFy";
import { alphabetical } from "@/core/utils/sortOrder";
import { fyPeriodChips, periodBounds } from "@/core/book/periodFilter";
import { yearForPeriod } from "@/core/report/periodYear";
import { fireDate } from "@/schema-utils";
import {
  Check,
  CheckCircleOutline,
  Download,
  ErrorOutline,
  PictureAsPdfOutlined,
  ShareOutlined,
  TableViewOutlined,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  Dialog,
  LinearProgress,
  Snackbar,
  Stack,
  Typography,
} from "@mui/material";
import dayjs from "dayjs";
import FileSaver from "file-saver";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CustomReport,
  DEFAULT_CUSTOM,
  ReportConfigPanel,
  ReportPreset,
  buildConfig,
} from "./ReportConfigPanel";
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

/** Said only when another window or app is in front. */
const notifyReady = (fileName: string) => notifyIfAway("Your report is ready", fileName);

const STEPS = [
  { at: 0.08, label: "Open books" },
  { at: 0.18, label: "Prepare data" },
  { at: 0.32, label: "Lay out statements" },
  { at: 0.48, label: "Render pages" },
  { at: 0.96, label: "Package file" },
];

type Phase = "idle" | "configure" | "running" | "done" | "error";

/** Phones share the file itself; elsewhere WhatsApp opens with a short note. */
async function shareFile(file: File, text: string): Promise<"shared" | "opened"> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
    } catch (error) {
      // Closing the share sheet is not an error.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        throw error;
      }
    }
    return "shared";
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  return "opened";
}

const CUSTOM_KEY = "rng-books:pdf-custom";

export const DownloadReport = () => {
  const fy = useFYWatch();
  const { ensureFullYear, ensureBookEntries, snapshotFy } = useYearContext();
  const params = useParams<{ book_id?: string }>();
  const books = useMemo(
    () => [
      ...alphabetical(fy.ledgers).map((b) => ({ id: b.id, name: b.name, kind: "Ledger" as const })),
      ...alphabetical(fy.accounts).map((b) => ({ id: b.id, name: b.name, kind: "Account" as const })),
    ],
    [fy.ledgers, fy.accounts]
  );
  const currentBook = books.find((b) => b.id === params?.book_id) ?? null;
  const [preset, setPreset] = useState<ReportPreset>("full");
  const chips = useMemo(
    () => fyPeriodChips(fy.name, fireDate(fy.fyStart), fireDate(fy.fyEnd)),
    [fy.name, fy.fyStart, fy.fyEnd]
  );
  const [periodId, setPeriodId] = useState("fy");
  const periodChip = chips.find((chip) => chip.id === periodId) ?? chips[0];
  /** "" for the whole year, else e.g. "Q2 (Jul–Sep 2026)" or "Aug 2026". */
  const periodLabel = (() => {
    if (periodChip.period.kind === "fy") return "";
    const { start, end } = periodBounds(periodChip.period, fireDate(fy.fyStart), fireDate(fy.fyEnd));
    return periodChip.period.kind === "quarter"
      ? `${periodChip.label} (${start.format("MMM")}–${end.format("MMM YYYY")})`
      : start.format("MMM YYYY");
  })();
  const [custom, setCustomState] = useState<CustomReport>(DEFAULT_CUSTOM);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_KEY);
      if (saved) setCustomState({ ...DEFAULT_CUSTOM, ...JSON.parse(saved) });
    } catch {}
  }, []);
  const setCustom = (value: CustomReport) => {
    setCustomState(value);
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(value));
    } catch {}
  };
  const openConfigure = () => {
    if (phase === "running") return;
    setPreset(currentBook ? "book" : "full");
    setPhase("configure");
  };
  const workerRef = useRef<Worker | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState("Preparing the statement...");
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [format, setFormat] = useState<"pdf" | "excel">("pdf");
  const [made, setMade] = useState<File | null>(null);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const stopWorker = () => {
    workerRef.current?.terminate();
    workerRef.current = null;
  };

  // Search (Ctrl + K) can ask for the report: open the same choices.
  const openRef = useRef(openConfigure);
  openRef.current = openConfigure;
  useEffect(() => {
    const listener = (event: Event) => {
      const as = (event as CustomEvent<"pdf" | "excel" | undefined>).detail;
      if (as) setFormat(as);
      openRef.current();
    };
    window.addEventListener("rng:open-report", listener);
    return () => window.removeEventListener("rng:open-report", listener);
  }, []);

  const fail = (message: string) => {
    stopWorker();
    setError(message);
    setPhase("error");
  };

  const startDownload = async (as: "pdf" | "excel" = format) => {
    if (phase === "running") {
      return;
    }
    setFormat(as);
    setMade(null);
    const base = buildConfig(preset, custom, books, currentBook);
    const config = periodLabel ? { ...base, title: `${base.title} · ${periodLabel}` } : base;

    setPhase("running");
    setError(null);
    setProgress(0.02);
    setLabel("Loading every entry of the year...");

    try {
      // Read only what the report prints: the year's balances need no extra
      // reads, but balances as on an earlier day are worked out from entries.
      const needsEntries = config.entries || !!config.bookSummary || !!config.transfers;
      const needsAll = !!periodLabel && (config.statements || config.summaries);
      if (needsAll || ((needsEntries || periodLabel) && config.bookIds.length)) {
        if (needsAll || config.bookIds.length >= books.length) {
          await ensureFullYear();
        } else {
          for (const id of config.bookIds) {
            await ensureBookEntries(id);
          }
        }
      }
    } catch {
      fail("The year's entries could not be loaded. Check the connection and try again.");
      return;
    }
    const whole = snapshotFy();
    const bounds = periodBounds(periodChip.period, fireDate(fy.fyStart), fireDate(fy.fyEnd));
    const snapshot = whole && yearForPeriod(whole, bounds.start.toDate(), bounds.end.toDate());
    if (!snapshot) {
      fail("The books are still opening. Try again in a moment.");
      return;
    }

    const subject = preset === "book" && currentBook ? ` - ${currentBook.name}` : "";
    const stamp = dayjs().format("YYYY-MM-DD");
    // Slashes and the like are not allowed in file names.
    const baseName = `${snapshot.company.name} - FY ${snapshot.name}${subject} - ${config.title} - ${stamp}`.replace(/[\\/:*?"<>|]/g, "-");
    setFileName(`${config.title}${subject ? " ·" + subject.slice(2) : ""} · FY ${snapshot.name}`);

    if (as === "excel") {
      try {
        setProgress(0.4);
        setLabel("Writing the Excel sheets...");
        const { reportExcelBlob } = await import("@/core/report-excel/buildWorkbook");
        const blob = await reportExcelBlob(snapshot, config);
        const file = new File([blob], `${baseName}.xlsx`, { type: blob.type });
        FileSaver.saveAs(file, file.name);
        setMade(file);
        setProgress(1);
        setLabel("Saved to your downloads");
        setPhase("done");
        notifyReady(file.name);
      } catch (err) {
        console.error("Excel report error", err);
        fail("The Excel file could not be made. Try again.");
      }
      return;
    }

    setProgress(0.04);
    setLabel("Starting the PDF engine...");

    stopWorker();
    let worker: Worker;
    try {
      worker = new Worker(
        new URL("../core/report-pdf/pdfReport.worker.ts", import.meta.url)
      );
    } catch {
      fail("The PDF engine could not start in this browser.");
      return;
    }
    workerRef.current = worker;

    const name = `${baseName}.pdf`;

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
        setMade(new File([blob], message.fileName, { type: "application/pdf" }));
        setProgress(1);
        setLabel("Saved to your downloads");
        setPhase("done");
        notifyReady(message.fileName);
        stopWorker();
        return;
      }
      fail(message.message);
    };

    worker.onerror = (event) => {
      console.error("PDF worker error", event.message, event.filename, event.lineno, event);
      event.preventDefault();
      fail(
        "The PDF engine stopped unexpectedly. If the app was just updated, reload the page and try again."
      );
    };

    worker.postMessage({
      fyJson: serializeFyForWorker(snapshot),
      fileName: name,
      config,
    });
  };

  const close = () => {
    if (phase === "running") {
      stopWorker();
      setToast("PDF cancelled.");
    }
    setPhase("idle");
  };

  const pct = Math.round(progress * 100);
  const chosen = buildConfig(preset, custom, books, currentBook);
  const nothingChosen = !chosen.statements && !chosen.summaries && chosen.bookIds.length === 0;
  const kind = format === "excel" ? "Excel file" : "PDF";

  const share = async () => {
    if (!made) return;
    try {
      const how = await shareFile(made, `${fy.company?.name}: ${fileName}`);
      if (how === "opened") {
        setToast("Attach the file from your downloads in WhatsApp.");
      }
    } catch {
      setToast("This device could not share the file. It is in your downloads.");
    }
  };

  return (
    <>
      <ShortcutButton
        size="small"
        title="PDF or Excel report: full, this book or custom"
        color="primary"
        variant="outlined"
        shortcut={"SHIFT+P"}
        onClick={openConfigure}
        startIcon={<Download />}
        sx={{
          height: 36,
          minWidth: 36,
          flexShrink: 0,
          px: { xs: 0, sm: 1.5 },
          "& .MuiButton-startIcon": { mr: { xs: 0, sm: 0.75 }, ml: { xs: 0, sm: -0.5 } },
        }}
      >
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
          Report
        </Box>
      </ShortcutButton>

      <Dialog
        open={phase !== "idle"}
        onClose={phase === "running" ? undefined : close}
        fullWidth
        maxWidth={phase === "configure" ? "md" : "xs"}
        PaperProps={{ sx: { borderRadius: 4, m: { xs: 1, sm: 2 }, width: { xs: "calc(100% - 16px)", sm: undefined }, maxHeight: { xs: "calc(100% - 16px)", sm: "calc(100% - 32px)" } } }}
      >
        {phase === "configure" ? (
          <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
            <Box sx={{ overflowY: "auto", minHeight: 0, p: { xs: 2, sm: 2.5 }, pb: { xs: 1.5, sm: 1.5 } }}>
            <Typography sx={{ fontWeight: 800, fontSize: 18, letterSpacing: -0.3 }}>Report</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {fy.company?.name} · FY {fy.name}
            </Typography>
            <Typography sx={{ fontSize: 12, fontWeight: 700, color: "text.secondary", mb: 0.75 }}>Period</Typography>
            <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mb: 2 }}>
              {chips.map((chip) => (
                <Chip
                  key={chip.id}
                  label={chip.label}
                  size="small"
                  clickable
                  onClick={() => setPeriodId(chip.id)}
                  color={chip.id === periodId ? "primary" : "default"}
                  variant={chip.id === periodId ? "filled" : "outlined"}
                  sx={{ fontWeight: 700 }}
                />
              ))}
            </Stack>
            {periodLabel ? (
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: -1.25, mb: 2 }}>
                Entries of {periodLabel} only. Balance Sheet and balances as on {
                  periodBounds(periodChip.period, fireDate(fy.fyStart), fireDate(fy.fyEnd)).end.format("DD-MM-YY")
                }.
              </Typography>
            ) : null}
            <ReportConfigPanel
              preset={preset}
              setPreset={setPreset}
              custom={custom}
              setCustom={setCustom}
              books={books}
              currentBook={currentBook}
            />
            </Box>
            <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="flex-end" sx={{ flexShrink: 0, px: { xs: 2, sm: 2.5 }, py: 1.5, borderTop: "1px solid #E4E4E7" }}>
              <Button onClick={close} color="inherit">
                Cancel
              </Button>
              <Button
                variant="outlined"
                startIcon={<TableViewOutlined />}
                onClick={() => startDownload("excel")}
                disabled={nothingChosen}
              >
                Excel
              </Button>
              <Button
                variant="contained"
                startIcon={<Download />}
                onClick={() => startDownload("pdf")}
                disabled={nothingChosen}
              >
                Create PDF
              </Button>
            </Stack>
          </Box>
        ) : (
        <Box sx={{ p: { xs: 2.5, sm: 3 } }}>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 2.5 }}>
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: 3,
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
                bgcolor: phase === "error" ? "error.light" : phase === "done" ? "success.light" : "#F4F4F5",
                color: phase === "error" ? "error.main" : phase === "done" ? "success.main" : "text.primary",
              }}
            >
              {phase === "error" ? (
                <ErrorOutline />
              ) : phase === "done" ? (
                <CheckCircleOutline />
              ) : (
                <PictureAsPdfOutlined />
              )}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 17, letterSpacing: -0.3 }}>
                {phase === "error"
                  ? `${kind} could not be made`
                  : phase === "done"
                    ? "Report downloaded"
                    : `Making your ${kind}`}
              </Typography>
              <Typography noWrap variant="body2" color="text.secondary">
                {fileName || fy.name}
              </Typography>
            </Box>
          </Stack>

          {phase === "error" ? (
            <Typography
              variant="body2"
              sx={{ bgcolor: "#FAFAFA", border: 1, borderColor: "divider", borderRadius: 2, p: 1.5, mb: 2.5 }}
            >
              {error}
            </Typography>
          ) : (
            <>
              <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ mb: 0.75 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {label}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {pct}%
                </Typography>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={pct}
                sx={{
                  height: 6,
                  borderRadius: 99,
                  bgcolor: "#F4F4F5",
                  "& .MuiLinearProgress-bar": { borderRadius: 99, bgcolor: "#52525B" },
                }}
              />
              <Stack spacing={0.75} sx={{ mt: 2, mb: 2.5 }}>
                {(format === "excel" ? [] : STEPS).map((step, index) => {
                  const next = STEPS[index + 1]?.at ?? 1.01;
                  const done = progress >= next || phase === "done";
                  const active = !done && progress >= step.at;
                  return (
                    <Stack key={step.label} direction="row" spacing={1.25} alignItems="center">
                      <Box
                        sx={{
                          width: 18,
                          height: 18,
                          borderRadius: "50%",
                          display: "grid",
                          placeItems: "center",
                          flexShrink: 0,
                          border: done ? "none" : "1.5px solid",
                          borderColor: active ? "#52525B" : "#D4D4D8",
                          bgcolor: done ? "#52525B" : "transparent",
                          color: "#fff",
                          "& svg": { fontSize: 12 },
                        }}
                      >
                        {done ? <Check /> : active ? (
                          <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "#52525B" }} />
                        ) : null}
                      </Box>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: active ? 700 : 500,
                          color: done || active ? "text.primary" : "text.secondary",
                        }}
                      >
                        {step.label}
                      </Typography>
                    </Stack>
                  );
                })}
              </Stack>
            </>
          )}

          <Stack direction="row" spacing={1} justifyContent="flex-end">
            {phase === "running" ? (
              <>
                <Typography variant="caption" color="text.secondary" sx={{ flex: 1, alignSelf: "center" }}>
                  You can keep working; it runs in the background.
                </Typography>
                <Button onClick={close} color="inherit">
                  Cancel
                </Button>
              </>
            ) : phase === "error" ? (
              <>
                <Button onClick={close} color="inherit">
                  Close
                </Button>
                <Button variant="contained" onClick={() => startDownload()}>
                  Try again
                </Button>
              </>
            ) : (
              <>
                {made ? (
                  <Button variant="outlined" startIcon={<ShareOutlined />} onClick={share}>
                    Share on WhatsApp
                  </Button>
                ) : null}
                <Button variant="contained" onClick={close}>
                  Done
                </Button>
              </>
            )}
          </Stack>
        </Box>
        )}
      </Dialog>

      <Snackbar
        open={!!toast}
        autoHideDuration={3000}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </>
  );
};
