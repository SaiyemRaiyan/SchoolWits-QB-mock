"use client";

import { AlertTriangle, Check, Clock, Eye, Loader2, RotateCcw, Trash2, Upload, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { UploadJob, UploadStatus } from "@/lib/api";
import { cn } from "@/lib/utils";

const STATUS: Record<UploadStatus, { label: string; className: string; icon: React.ComponentType<{ className?: string }> }> = {
  uploading: { label: "Uploading", className: "bg-chip text-ink-muted", icon: Upload },
  queued: { label: "Waiting", className: "bg-chip text-ink-muted", icon: Clock },
  running: { label: "Reading", className: "bg-brand-tint text-brand", icon: Loader2 },
  review: { label: "Needs review", className: "bg-marker/25 text-ink", icon: Eye },
  done: { label: "Saved", className: "bg-ok/15 text-ok", icon: Check },
  skipped: { label: "Already in bank", className: "bg-chip text-ink-muted", icon: Check },
  failed: { label: "Failed", className: "bg-bad/10 text-bad", icon: X },
  discarded: { label: "Discarded", className: "bg-chip text-ink-muted", icon: X },
};

export function UploadStatusPill({ status }: { status: UploadStatus }) {
  const s = STATUS[status];
  const Icon = s.icon;
  return (
    <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap", s.className)}>
      <Icon className={cn("size-3.5", status === "running" && "animate-spin")} aria-hidden />
      {s.label}
    </span>
  );
}

const time = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Every upload, newest first, with what it is doing and what to do next. */
export function UploadQueue({
  jobs,
  reviewing,
  onReview,
  onRetry,
  onRemove,
}: {
  jobs: UploadJob[];
  reviewing: number | null;
  onReview: (id: number) => void;
  onRetry: (id: number) => void;
  onRemove: (job: UploadJob) => void;
}) {
  if (!jobs.length) return <p className="py-8 text-center text-ink-muted">Nothing uploaded yet.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Folder</TableHead>
          <TableHead>Paper</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Questions</TableHead>
          <TableHead>Warnings</TableHead>
          <TableHead>Updated</TableHead>
          <TableHead className="text-right">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {jobs.map((j) => (
          <TableRow key={j.id} className={cn(reviewing === j.id && "bg-brand-tint hover:bg-brand-tint")}>
            <TableCell className="max-w-[260px] truncate text-ink" title={j.files.join(", ")}>
              {j.folder || j.files[0]}
              <span className="ml-2 text-[13px] text-ink-muted">{j.mode === "review" ? "single" : "bulk"}</span>
            </TableCell>
            <TableCell className="font-code font-semibold text-ink">{j.label || "—"}</TableCell>
            <TableCell>
              <div className="flex flex-col items-start gap-1">
                <UploadStatusPill status={j.status} />
                {j.status === "running" && j.step && <span className="text-[13px] text-ink-muted">{j.step}</span>}
                {j.status === "failed" && j.error && (
                  <span className="max-w-[320px] text-[13px] whitespace-normal text-bad">{j.error}</span>
                )}
              </div>
            </TableCell>
            <TableCell className="text-right font-code">{j.questionCount || "—"}</TableCell>
            <TableCell>
              {j.warnings.length ? (
                <span className="inline-flex items-center gap-1 text-[13px] text-ink-muted" title={j.warnings.map((w) => w.message).join("\n")}>
                  <AlertTriangle className="size-3.5" /> {j.warnings.length}
                </span>
              ) : (
                <span className="text-ink-muted">—</span>
              )}
            </TableCell>
            <TableCell className="text-[13px] text-ink-muted">{time(j.updatedAt)}</TableCell>
            <TableCell className="text-right">
              <div className="flex justify-end gap-1">
                {j.status === "review" && (
                  <Button size="sm" onClick={() => onReview(j.id)}>
                    <Eye className="size-3.5" /> Review
                  </Button>
                )}
                {j.status === "failed" && (
                  <Button size="sm" variant="outline" onClick={() => onRetry(j.id)}>
                    <RotateCcw className="size-3.5" /> Retry
                  </Button>
                )}
                {j.status !== "running" && (
                  <Button size="icon" variant="ghost" aria-label={`Remove ${j.folder || "this upload"} from the list`} onClick={() => onRemove(j)}>
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
