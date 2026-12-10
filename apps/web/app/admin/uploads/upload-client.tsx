"use client";

import { CheckCircle2, FileText, FileType, FolderOpen, Loader2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { AdminHeader } from "@/components/admin/admin-shell";
import { PressButton } from "@/components/ds/press-button";
import { Dropzone } from "@/components/upload/dropzone";
import { ExistingPapers } from "@/components/upload/existing-papers";
import { PreviewPanel } from "@/components/upload/preview-panel";
import { UploadQueue } from "@/components/upload/upload-queue";
import { WarningsList } from "@/components/upload/warnings-list";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  commitUpload,
  deletePaper,
  deleteUpload,
  getAllPapers,
  getUpload,
  getUploads,
  invalidateReferenceData,
  retryUpload,
  uploadFolder,
  type Paper,
  type UploadJob,
} from "@/lib/api";
import { fromDrop, fromInput, groupFolders, type PaperFolder } from "@/lib/upload-folders";
import { cn } from "@/lib/utils";

const ACTIVE = new Set(["uploading", "queued", "running"]);

/**
 * Uploads, all read on the server: figures are cut from the question paper
 * PDF, TikZ diagrams are drawn, and the reader's checks run. A single paper
 * waits for you to review it; bulk folders are saved on their own unless a
 * check needs a look. Uploaded files are deleted once a paper is saved.
 */
export function UploadClient() {
  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [jobs, setJobs] = useState<UploadJob[]>([]);
  const [papers, setPapers] = useState<Paper[]>([]);
  const [reviewing, setReviewing] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<UploadJob | null>(null);
  const reviewRef = useRef<HTMLDivElement>(null);
  // The upload under review, with the paper the server read.
  const [loaded, setLoaded] = useState<UploadJob | null>(null);
  const [loadError, setLoadError] = useState("");
  const reviewJob = loaded && loaded.id === reviewing ? loaded : null;
  useEffect(() => {
    if (reviewing === null) return;
    let alive = true;
    getUpload(reviewing).then(
      (j) => alive && setLoaded(j),
      (e: Error) => alive && setLoadError(e.message),
    );
    return () => {
      alive = false;
    };
  }, [reviewing]);

  const loadJobs = useCallback(() => getUploads().then(setJobs, (e: Error) => setError(e.message)), []);
  const loadPapers = useCallback(() => {
    invalidateReferenceData();
    getAllPapers().then(setPapers, () => setPapers([]));
  }, []);
  useEffect(() => {
    void loadJobs();
    loadPapers();
  }, [loadJobs, loadPapers]);

  // Watch the queue while anything in it is moving.
  const moving = sending || jobs.some((j) => ACTIVE.has(j.status));
  const savedCount = jobs.filter((j) => j.status === "done").length;
  const lastSaved = useRef(savedCount);
  useEffect(() => {
    if (!moving) return;
    const t = setInterval(() => void loadJobs(), 3000);
    return () => clearInterval(t);
  }, [moving, loadJobs]);
  useEffect(() => {
    if (savedCount !== lastSaved.current) loadPapers();
    lastSaved.current = savedCount;
  }, [savedCount, loadPapers]);

  // A single upload opens for review as soon as the server has read it.
  const waitingFor = useRef<number | null>(null);
  useEffect(() => {
    const id = waitingFor.current;
    const job = id === null ? undefined : jobs.find((j) => j.id === id);
    if (job && !ACTIVE.has(job.status)) {
      waitingFor.current = null;
      if (job.status === "review") openReview(job.id);
    }
  }, [jobs]);

  function openReview(id: number) {
    setReviewing(id);
    requestAnimationFrame(() => reviewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  async function send(folders: PaperFolder[], kind: "auto" | "review", replace: boolean, onEach?: (i: number, sent: number, total: number) => void) {
    setSending(true);
    setError("");
    const failed: string[] = [];
    for (let i = 0; i < folders.length; i++) {
      const f = folders[i];
      try {
        const job = await uploadFolder(
          { folder: f.folder, files: f.files, mode: kind, replace, subject: f.subject },
          (sent, total) => onEach?.(i, sent, total),
        );
        if (kind === "review") waitingFor.current = job.id;
      } catch (e) {
        failed.push(`${f.folder}: ${(e as Error).message}`);
      }
      void loadJobs();
    }
    setSending(false);
    if (failed.length) setError(failed.join("\n"));
    return failed.length === 0;
  }

  return (
    <div className="max-w-7xl text-ink">
      <AdminHeader
        title="Uploads"
        description="Papers are read on the server: figures are cut from the question paper PDF, TikZ diagrams are drawn, and the usual checks run. The uploaded files are deleted once a paper is saved."
        action={
          <ToggleGroup
            value={[mode]}
            onValueChange={(v: string[]) => v[0] && setMode(v[0] as "single" | "bulk")}
            className="rounded-[12px] bg-brand-tint p-1"
            aria-label="Upload one paper or many"
          >
            <ToggleGroupItem value="single" className="h-10 rounded-[10px] px-4 font-semibold data-[pressed]:bg-page data-[pressed]:text-ink">
              Single paper
            </ToggleGroupItem>
            <ToggleGroupItem value="bulk" className="h-10 rounded-[10px] px-4 font-semibold data-[pressed]:bg-page data-[pressed]:text-ink">
              Bulk folders
            </ToggleGroupItem>
          </ToggleGroup>
        }
      />

      {(error || loadError) && (
        <p role="alert" className="mb-6 rounded-[12px] bg-bad/10 px-4 py-3 text-[15px] font-semibold whitespace-pre-line text-bad">
          {[error, loadError].filter(Boolean).join("\n")}
        </p>
      )}

      {/* Upload and review on the left, the paper as students will read it on the right. */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(24rem,30rem)_minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-5">
          {mode === "single" ? (
            <SingleUpload busy={sending} onSend={(folder) => send([folder], "review", true)} />
          ) : (
            <BulkUpload busy={sending} onSend={(folders, replace, onEach) => send(folders, "auto", replace, onEach)} />
          )}

          {reviewing !== null && (
            <div ref={reviewRef} className="scroll-mt-24">
              <ReviewPanel
                key={reviewing}
                id={reviewing}
                job={reviewJob}
                onClose={() => setReviewing(null)}
                onChanged={() => {
                  void loadJobs();
                  loadPapers();
                }}
              />
            </div>
          )}
        </div>

        <div className="min-w-0 xl:sticky xl:top-24 xl:self-start">
          <PreviewPanel
            questions={reviewJob?.result?.questions ?? []}
            label={reviewJob?.result?.paper?.paperId ?? reviewJob?.label ?? null}
          />
        </div>
      </div>

      <Card className="mt-8 ring-line">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-ink">Upload queue</CardTitle>
          <CardDescription className="text-ink-muted">
            Read one at a time on the server. Bulk folders save on their own; a paper already in the bank is skipped unless you
            chose to replace it, and one with a serious warning waits for review.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UploadQueue
            jobs={jobs}
            reviewing={reviewing}
            onReview={openReview}
            onRetry={(id) => void retryUpload(id).then(loadJobs, (e: Error) => setError(e.message))}
            onRemove={setRemoving}
          />
        </CardContent>
      </Card>

      <section className="mt-8">
        <ExistingPapers
          papers={papers}
          onDelete={async (key) => {
            await deletePaper(key);
            loadPapers();
          }}
        />
      </section>

      <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removing?.folder || "this upload"}?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.status === "review" || removing?.status === "failed" || removing?.status === "queued"
                ? "Its files are deleted from the server and it is not saved. Papers already in the bank are not touched."
                : "It goes from this list. Papers already in the bank are not touched."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!removing) return;
                try {
                  await deleteUpload(removing.id);
                  if (reviewing === removing.id) setReviewing(null);
                } catch (e) {
                  setError((e as Error).message);
                }
                setRemoving(null);
                void loadJobs();
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** One paper: its questions .tex, answers .tex and question paper PDF. */
function SingleUpload({ busy, onSend }: { busy: boolean; onSend: (folder: PaperFolder) => Promise<boolean> }) {
  const [qp, setQp] = useState<File | null>(null);
  const [qa, setQa] = useState<File | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const [progress, setProgress] = useState("");

  async function start() {
    if (!qp) return;
    const files = [qp, qa, pdf].filter((f): f is File => Boolean(f));
    const [folder] = groupFolders(files.map((file) => ({ file, path: `${qp.name.replace(/\.tex$/i, "")}/${file.name}` })));
    if (!folder) return;
    const ok = await onSend({ ...folder, folder: qp.name.replace(/\.tex$/i, "") }).finally(() => setProgress(""));
    if (ok) {
      setQp(null);
      setQa(null);
      setPdf(null);
    }
  }

  return (
    <Card className="ring-line">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-ink">One paper</CardTitle>
        <CardDescription className="text-ink-muted">
          It is read on the server and opens below for review. Nothing is saved until you press Save.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3">
          <Dropzone
            id="tex-q"
            title="Questions .tex"
            hint="\examq · parts · \qfig"
            accept=".tex,text/plain"
            icon={<FileText className="size-5" />}
            filled={qp?.name}
            onFiles={(f) => f[0] && setQp(f[0])}
          />
          <Dropzone
            id="tex-a"
            title="Answers .tex"
            hint="mstab · ansbox"
            accept=".tex,text/plain"
            icon={<CheckCircle2 className="size-5" />}
            filled={qa?.name}
            onFiles={(f) => f[0] && setQa(f[0])}
          />
          <Dropzone
            id="source-pdf"
            title="Question paper PDF"
            hint="figures are cut from this"
            accept="application/pdf,.pdf"
            icon={<FileType className="size-5" />}
            filled={pdf ? `${pdf.name} · ${Math.round(pdf.size / 1024)} KB` : null}
            onFiles={(f) => f[0] && setPdf(f[0])}
          />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <PressButton onClick={() => void start()} disabled={!qp || busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            {busy ? progress || "Uploading…" : "Upload and read"}
          </PressButton>
          {!pdf && qp && <p className="text-[15px] text-ink-muted">No PDF: figures cut from the paper will be missing.</p>}
        </div>
      </CardContent>
    </Card>
  );
}

/** Many papers: a parent folder, or several paper folders, picked or dropped. */
function BulkUpload({
  busy,
  onSend,
}: {
  busy: boolean;
  onSend: (folders: PaperFolder[], replace: boolean, onEach: (i: number, sent: number, total: number) => void) => Promise<boolean>;
}) {
  const [folders, setFolders] = useState<PaperFolder[]>([]);
  const [replace, setReplace] = useState(false);
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState<{ i: number; pct: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function start() {
    const ok = await onSend(folders, replace, (i, sent, total) => setProgress({ i, pct: Math.round((sent / Math.max(total, 1)) * 100) }));
    setProgress(null);
    if (ok) setFolders([]);
  }

  return (
    <Card className="ring-line">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-ink">Many papers</CardTitle>
        <CardDescription className="text-ink-muted">
          Choose a folder of paper folders, or drop several. Each folder holds one paper: the questions .tex, the answers .tex
          and the question paper PDF.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div
          role="button"
          tabIndex={0}
          aria-label="Choose or drop paper folders"
          onClick={() => input.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), input.current?.click())}
          onDragEnter={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={() => setOver(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setOver(false);
            setFolders(groupFolders(await fromDrop(e.dataTransfer)));
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-2 rounded-[12px] border-2 border-dashed p-8 text-center transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
            over ? "border-solid border-brand bg-brand-tint" : folders.length ? "border-solid border-ok bg-ok/5" : "border-edge hover:bg-chip",
          )}
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-brand-tint text-brand">
            <FolderOpen className="size-5" />
          </span>
          <p className="text-[15px] font-semibold">
            {folders.length ? `${folders.length} paper folder${folders.length === 1 ? "" : "s"} found · choose again` : "Choose or drop folders"}
          </p>
          <p className="text-[13px] text-ink-muted">Only .tex and .pdf files are sent; anything else in the folders is ignored.</p>
          <input
            ref={input}
            type="file"
            multiple
            className="hidden"
            {...{ webkitdirectory: "", directory: "" }}
            onChange={(e) => {
              if (e.target.files) setFolders(groupFolders(fromInput(e.target.files)));
              e.target.value = "";
            }}
          />
        </div>

        {folders.length > 0 && (
          <>
            <div className="max-h-80 overflow-y-auto rounded-[12px] border border-line [scrollbar-width:thin]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Folder</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Files</TableHead>
                    <TableHead className="w-28">Sent</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {folders.map((f, i) => {
                    const hasPdf = f.files.some((x) => /\.pdf$/i.test(x.name));
                    const texCount = f.files.filter((x) => /\.tex$/i.test(x.name)).length;
                    return (
                      <TableRow key={f.folder}>
                        <TableCell className="font-semibold text-ink">{f.folder}</TableCell>
                        <TableCell className="text-ink-muted">{f.subject || f.code || "—"}</TableCell>
                        <TableCell className="text-ink-muted">
                          {texCount} .tex{hasPdf ? " · PDF" : <span className="text-bad"> · no PDF</span>}
                        </TableCell>
                        <TableCell className="font-code text-[13px] text-ink-muted">
                          {progress ? (i < progress.i ? "✓" : i === progress.i ? `${progress.pct}%` : "") : ""}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <PressButton onClick={() => void start()} disabled={busy}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                {busy && progress ? `Sending ${progress.i + 1} of ${folders.length}…` : `Upload ${folders.length} paper${folders.length === 1 ? "" : "s"}`}
              </PressButton>
              <label className="flex items-center gap-2 text-[15px] text-ink">
                <Checkbox checked={replace} onCheckedChange={(v) => setReplace(Boolean(v))} />
                Replace papers already in the bank
              </label>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** The paper under review: its warnings, and Save or Discard. The preview is beside it. */
function ReviewPanel({
  id,
  job,
  onClose,
  onChanged,
}: {
  id: number;
  job: UploadJob | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const act = async (what: "save" | "discard") => {
    setStatus(what === "save" ? "Saving…" : "Discarding…");
    setError("");
    try {
      if (what === "save") {
        await commitUpload(id);
        setSaved(true);
      } else {
        await deleteUpload(id);
        onClose();
      }
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStatus("");
    }
  };

  const result = job?.result;
  return (
    <Card className="ring-2 ring-brand">
      <CardHeader className="grid gap-3">
        <div>
          <CardTitle className="text-lg font-semibold text-ink">Review {job?.label || job?.folder || "upload"}</CardTitle>
          <CardDescription className="text-ink-muted">
            {job?.paperKey && !saved ? "This paper is already in the bank: saving replaces its questions." : "Check it against the paper, then save or discard."}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {saved ? (
            <>
              <p className="text-[15px] font-semibold text-ok">Saved {job?.questionCount} questions.</p>
              <Link href="/browse" className="text-[15px] font-semibold text-brand underline underline-offset-4">
                Browse them
              </Link>
              <PressButton variant="quiet" onClick={onClose}>
                Close
              </PressButton>
            </>
          ) : (
            <>
              <PressButton variant="secondary" onClick={() => void act("discard")} disabled={Boolean(status) || !job}>
                Discard
              </PressButton>
              <PressButton onClick={() => void act("save")} disabled={Boolean(status) || !result}>
                {status === "Saving…" ? "Saving…" : "Save to bank"}
              </PressButton>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent className="grid gap-5">
        {error && <p className="rounded-[12px] bg-bad/10 px-4 py-3 text-[15px] font-semibold text-bad">{error}</p>}
        {!job && !error && <p className="text-ink-muted">Loading…</p>}
        {job && job.warnings.length === 0 && <p className="text-[15px] text-ok">No warnings.</p>}
        {job && job.warnings.length > 0 && <WarningsList warnings={job.warnings} />}
      </CardContent>
    </Card>
  );
}
