"use client";

import { notifyIfAway } from "@/core/pwa/notify";
import { useFYWatch } from "@/core";
import { useYearContext } from "@/core/year";
import { shareFile } from "@/core/utils/shareFile";
import { alphabetical } from "@/core/utils/sortOrder";
import { PeriodChips } from "@/core/book/PeriodChips";
import { fyPeriodChips, periodBounds } from "@/core/book/periodFilter";
import { useHasKeyboard } from "@/core/keyboard/hasKeyboard";
import { yearForPeriod } from "@/core/report/periodYear";
import { fireDate } from "@/schema-utils";
import { FileDownloadOutlined, OpenInNew, PictureAsPdfOutlined, ShareOutlined, TableViewOutlined } from "@mui/icons-material";
import { Alert, Button, CircularProgress, DialogActions, DialogContent, DialogTitle, Snackbar } from "@mui/material";
import { Box, CloseButton, Dialog, Stack, Typography } from "@/components/ui";
import { barButton, tokens } from "@/core/theme/theme";
import dayjs from "dayjs";
import FileSaver from "file-saver";
import { usePathname } from "@/core/navigation/address";
import { readPlace } from "@/core/navigation/place";
import { useEffect, useMemo, useRef, useState } from "react";
import { CustomReport, DEFAULT_CUSTOM, ReportConfigPanel, ReportPreset, buildConfig, title } from "./ReportConfigPanel";
import { ShortcutButton } from "./ShortcutButton";

type Phase = "closed" | "choosing" | "making" | "done";
type Made = { file: File; title: string; about: string };

const CUSTOM_KEY = "rng-books:pdf-custom";
const kilobytes = (size: number) => (size < 1e6 ? `${Math.max(1, Math.round(size / 1024))} kB` : `${(size / 1048576).toFixed(1)} MB`);

export const DownloadReport = () => {
  const fy = useFYWatch();
  const { ensureVouchers, ensureBookEntries, snapshotFy } = useYearContext();
  const place = readPlace(usePathname());
  const openBookId = place.page === "book" ? place.bookId : null;
  const hasKeyboard = useHasKeyboard();
  const books = useMemo(
    () => [
      ...alphabetical(fy.ledgers).map((b) => ({ id: b.id, name: b.name, kind: "Ledger" as const })),
      ...alphabetical(fy.accounts).map((b) => ({ id: b.id, name: b.name, kind: "Account" as const })),
    ],
    [fy.ledgers, fy.accounts]
  );
  const currentBook = books.find((b) => b.id === openBookId) ?? null;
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
  const [phase, setPhase] = useState<Phase>("closed");
  const [format, setFormat] = useState<"pdf" | "excel">("pdf");
  /** What is going on while a file is made. */
  const [doing, setDoing] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /** Counts the files asked for: one that was given up says nothing any more. */
  const turn = useRef(0);
  const stopWorker = useRef<(() => void) | null>(null);

  const giveUp = () => {
    turn.current += 1;
    stopWorker.current?.();
    stopWorker.current = null;
  };
  useEffect(() => giveUp, []);

  const open = () => {
    if (phase === "making") return;
    setPreset(currentBook ? "book" : "full");
    setError(null);
    setPhase("choosing");
  };
  // Search (Ctrl + K) can ask for the report: open the same choices.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    const listener = (event: Event) => {
      const as = (event as CustomEvent<"pdf" | "excel" | undefined>).detail;
      if (as) setFormat(as);
      openRef.current();
    };
    window.addEventListener("rng:open-report", listener);
    return () => window.removeEventListener("rng:open-report", listener);
  }, []);

  const bounds = periodBounds(periodChip.period, fireDate(fy.fyStart), fireDate(fy.fyEnd));

  const make = async (as: "pdf" | "excel") => {
    if (phase === "making") return;
    giveUp();
    const own = turn.current;
    const base = buildConfig(preset, custom, books, currentBook);
    const config = periodLabel ? { ...base, title: `${base.title} · ${periodLabel}` } : base;
    setFormat(as);
    setError(null);
    setDoing("Loading the entries…");
    setPhase("making");
    try {
      try {
        // Read only what the report prints: the year's balances need no extra
        // reads, but balances as on an earlier day are worked out from entries.
        const needsEntries = config.entries || !!config.bookSummary || !!config.transfers;
        const needsAll = (!!periodLabel && (config.statements || config.summaries)) || (as === "pdf" && !!config.months);
        if (needsAll || ((needsEntries || periodLabel) && config.bookIds.length)) {
          if (needsAll || config.bookIds.length >= books.length) await ensureVouchers();
          else for (const id of config.bookIds) await ensureBookEntries(id);
        }
      } catch {
        throw new Error("The year's entries could not be loaded. Check the connection and try again.");
      }
      const whole = snapshotFy();
      const snapshot = whole && yearForPeriod(whole, bounds.start.toDate(), bounds.end.toDate());
      if (!snapshot) throw new Error("The books are still opening. Try again in a moment.");
      if (own !== turn.current) return;

      setDoing(as === "excel" ? "Writing the sheets…" : "Making the pages…");
      let blob: Blob;
      let pages = 0;
      if (as === "excel") {
        const { reportExcelBlob } = await import("@/core/report-excel/buildWorkbook");
        blob = await reportExcelBlob(snapshot, config);
      } else {
        const { reportPdf } = await import("@/core/report-pdf/reportPdf");
        if (own !== turn.current) return;
        const job = reportPdf(snapshot, config);
        stopWorker.current = job.stop;
        ({ blob, pages } = await job.made);
      }
      if (own !== turn.current) return;

      const subject = preset === "book" && currentBook ? currentBook.name : "";
      // Slashes and the like are not allowed in file names.
      const name = [snapshot.company.name, `FY ${snapshot.name}`, subject, config.title, dayjs().format("YYYY-MM-DD")].filter(Boolean).join(" - ").replace(/[\\/:*?"<>|]/g, "-");
      const file = new File([blob], `${name}.${as === "excel" ? "xlsx" : "pdf"}`, { type: blob.type });
      FileSaver.saveAs(file, file.name);
      setMade({ file, title: subject ? `${subject}: ${config.title}` : config.title, about: [pages ? `${pages} ${pages === 1 ? "page" : "pages"}` : "Excel file", kilobytes(file.size)].join(", ") });
      setPhase("done");
      // Said only when another window or app is in front.
      notifyIfAway("Your report is ready", file.name);
    } catch (problem) {
      if (own !== turn.current) return;
      console.error("Report error", problem);
      setError(as === "pdf" && problem instanceof Error ? problem.message : `The ${as === "excel" ? "Excel file" : "PDF"} could not be made. Try again.`);
      setPhase("choosing");
    }
  };

  const share = async () => {
    if (!made) return;
    try {
      if ((await shareFile(made.file, `${fy.company?.name}: ${made.title}, FY ${fy.name}`)) === "opened") setToast("Attach the file from your downloads in WhatsApp.");
    } catch {
      setToast("This device could not share the file. It is in your downloads.");
    }
  };
  const show = () => {
    if (!made) return;
    const address = URL.createObjectURL(made.file);
    window.open(address, "_blank", "noopener");
    window.setTimeout(() => URL.revokeObjectURL(address), 60000);
  };

  const making = phase === "making";
  const chosen = buildConfig(preset, custom, books, currentBook);
  const nothingChosen = !chosen.statements && !chosen.summaries && !chosen.months && chosen.bookIds.length === 0;
  const spinner = <CircularProgress size={16} color="inherit" />;

  return (
    <>
      <ShortcutButton
        size="small"
        title="PDF or Excel report: full, this book or custom"
        color="primary"
        variant="outlined"
        shortcut={"SHIFT+P"}
        onClick={open}
        startIcon={<FileDownloadOutlined />}
        sx={barButton}
      >
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
          Report
        </Box>
      </ShortcutButton>

      <Dialog open={phase !== "closed"} onClose={making ? undefined : () => setPhase("closed")} fullWidth maxWidth="sm" PaperProps={{ sx: { maxWidth: { sm: 620 } } }}>
        <DialogTitle>
          Report
          <Typography noWrap sx={{ fontSize: 13, color: "text.secondary" }}>
            {fy.company?.name}, FY {fy.name}
          </Typography>
          {making ? null : <CloseButton onClick={() => setPhase("closed")} />}
        </DialogTitle>
        {phase === "done" && made ? (
          <>
            <DialogContent>
              <Stack direction="row" alignItems="center" spacing={1.5} sx={{ p: 1.5, borderRadius: "14px", bgcolor: tokens.soft }}>
                <Box sx={{ width: 46, height: 46, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: "12px", bgcolor: "#fff", color: tokens.inkSoft }}>
                  {format === "excel" ? <TableViewOutlined /> : <PictureAsPdfOutlined />}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: 16, lineHeight: 1.3, overflowWrap: "anywhere" }}>{made.title}</Typography>
                  <Typography sx={{ fontSize: 13.5, color: "text.secondary" }}>{made.about}, saved in your downloads</Typography>
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button color="inherit" onClick={() => setPhase("choosing")}>
                Another report
              </Button>
              {/* A phone would only save the file a second time. */}
              {format === "pdf" && hasKeyboard ? (
                <Button variant="outlined" startIcon={<OpenInNew />} onClick={show}>
                  Open
                </Button>
              ) : null}
              <Button variant="contained" startIcon={<ShareOutlined />} onClick={() => void share()}>
                Share on WhatsApp
              </Button>
            </DialogActions>
          </>
        ) : (
          <>
            <DialogContent>
              <Box component="fieldset" disabled={making} sx={{ m: 0, p: 0, border: 0, minWidth: 0, transition: "opacity .15s", ...(making ? { opacity: 0.5, pointerEvents: "none" } : null) }}>
                <Typography sx={title}>Period</Typography>
                <Box sx={{ mb: 1.5 }}>
                  <PeriodChips chips={chips} value={periodChip.period} onChange={(period) => setPeriodId(period.id)} />
                </Box>
                {periodLabel ? (
                  <Typography sx={{ mt: -0.75, mb: 1.5, fontSize: 13, color: "text.secondary" }}>
                    Entries of {periodLabel} only. Balance Sheet and balances as on {bounds.end.format("DD-MM-YY")}.
                  </Typography>
                ) : null}
                <ReportConfigPanel preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} books={books} currentBook={currentBook} />
              </Box>
              {error ? (
                <Alert severity="error" sx={{ mt: 1.5 }}>
                  {error}
                </Alert>
              ) : null}
            </DialogContent>
            <DialogActions>
              {making ? (
                <>
                  <Typography role="status" sx={{ mr: "auto", fontSize: 13.5, color: "text.secondary" }}>
                    {doing}
                  </Typography>
                  <Button
                    color="inherit"
                    onClick={() => {
                      giveUp();
                      setPhase("choosing");
                    }}
                  >
                    Stop
                  </Button>
                </>
              ) : null}
              <Button variant="outlined" startIcon={making && format === "excel" ? spinner : <TableViewOutlined />} onClick={() => void make("excel")} disabled={nothingChosen || making}>
                Excel
              </Button>
              <Button variant="contained" startIcon={making && format === "pdf" ? spinner : <PictureAsPdfOutlined />} onClick={() => void make("pdf")} disabled={nothingChosen || making}>
                Create PDF
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Snackbar open={!!toast} autoHideDuration={3000} onClose={() => setToast(null)} message={toast} anchorOrigin={{ vertical: "bottom", horizontal: "center" }} />
    </>
  );
};
