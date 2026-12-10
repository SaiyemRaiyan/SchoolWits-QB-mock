"use client";

import { ChevronDown, ChevronRight, ExternalLink, Eye, Lock, Search } from "lucide-react";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";

import { AdminHeader } from "@/components/admin/admin-shell";
import { LockStatus } from "@/components/admin/lock-status";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getLockPapers, getLockQuestions, setLocks, type LockPaper, type LockQuestion } from "@/lib/api";
import { paperHref } from "@/lib/paper-format";
import { cn } from "@/lib/utils";

const ANY = "__any";
type Kind = "solution" | "video";

/**
 * Worked solutions and videos are paid and start hidden. Show or hide them
 * for a whole paper from its row, or one question at a time inside it.
 * The API removes a hidden one from everything students are sent.
 */
export function LockedClient() {
  const [papers, setPapers] = useState<LockPaper[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => getLockPapers().then(setPapers, (e: Error) => setError(e.message)), []);
  useEffect(() => {
    void load();
  }, [load]);

  const subjects = useMemo(() => [...new Set((papers ?? []).map((p) => p.subject))].sort(), [papers]);
  const shown = useMemo(() => {
    const needle = text.trim().toLowerCase();
    return (papers ?? []).filter(
      (p) =>
        (!subject || p.subject === subject) &&
        (!needle || `${p.label} ${p.subject} ${p.subjectCode} ${p.session} ${p.year}`.toLowerCase().includes(needle)),
    );
  }, [papers, text, subject]);

  /** One write, then the counts again. `numbers` empty means the whole paper. */
  const apply = async (paperKey: string, kind: Kind, visible: boolean, numbers?: number[]) => {
    const id = `${paperKey}|${kind}|${numbers?.join(",") ?? "all"}`;
    setBusy(id);
    setError("");
    try {
      await setLocks({ paperKey, numbers, [kind]: visible });
      await load();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="max-w-7xl">
      <AdminHeader
        title="Locked content"
        description="Worked solutions and videos are paid. They stay hidden from students until you show them, for a whole paper or one question at a time. Admins always see them, marked Hidden."
      />
      {error && <p className="mb-6 rounded-[12px] bg-bad/10 px-4 py-3 text-[15px] font-semibold text-bad">{error}</p>}

      <Card className="ring-line">
        <CardContent className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Search a paper, e.g. 4037 or 2016"
                aria-label="Search papers"
                className="h-10 pl-9"
              />
            </div>
            <Select
              items={{ [ANY]: "Every subject", ...Object.fromEntries(subjects.map((s) => [s, s])) }}
              value={subject || ANY}
              onValueChange={(v) => setSubject(v === ANY ? "" : String(v))}
            >
              <SelectTrigger aria-label="Subject" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY}>Every subject</SelectItem>
                {subjects.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <p className="text-sm text-ink-muted" role="status">
            {papers === null ? "Loading…" : `${shown.length} of ${papers.length} papers`}
          </p>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>Paper</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead className="text-right">Questions</TableHead>
                <TableHead>Worked solutions</TableHead>
                <TableHead>Videos</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((p) => {
                const isOpen = open === p.paperKey;
                return (
                  <Fragment key={p.paperKey}>
                    <TableRow className={cn(isOpen && "bg-brand-tint hover:bg-brand-tint")}>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-expanded={isOpen}
                          aria-label={`${isOpen ? "Close" : "Open"} the questions of ${p.label}`}
                          onClick={() => setOpen(isOpen ? null : p.paperKey)}
                        >
                          {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </Button>
                      </TableCell>
                      <TableCell className="font-code font-semibold text-ink">{p.label}</TableCell>
                      <TableCell className="text-ink-muted">{p.subject}</TableCell>
                      <TableCell className="text-right font-code">{p.questions}</TableCell>
                      <TableCell>
                        <PaperLock
                          shown={p.solutionsShown}
                          total={p.solutions}
                          busy={busy.startsWith(`${p.paperKey}|solution|all`)}
                          onSet={(v) => void apply(p.paperKey, "solution", v)}
                        />
                      </TableCell>
                      <TableCell>
                        <PaperLock
                          shown={p.videosShown}
                          total={p.videos}
                          busy={busy.startsWith(`${p.paperKey}|video|all`)}
                          onSet={(v) => void apply(p.paperKey, "video", v)}
                        />
                      </TableCell>
                      <TableCell>
                        <Link
                          href={paperHref(p.paperKey)}
                          aria-label={`Open ${p.label} in the viewer`}
                          className="inline-flex size-9 items-center justify-center rounded-lg text-ink-muted hover:bg-brand-tint hover:text-brand"
                        >
                          <ExternalLink className="size-4" />
                        </Link>
                      </TableCell>
                    </TableRow>
                    {isOpen && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={7} className="bg-brand-tint/40 p-0 whitespace-normal">
                          <QuestionLocks paper={p} busy={busy} onSet={apply} />
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
              {papers !== null && shown.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-ink-muted">
                    No paper matches.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

/** The status, then Show all / Hide all, whichever would change something. */
function PaperLock({ shown, total, busy, onSet }: { shown: number; total: number; busy: boolean; onSet: (v: boolean) => void }) {
  if (total === 0) return <LockStatus shown={0} total={0} />;
  return (
    <div className="flex items-center gap-2">
      <LockStatus shown={shown} total={total} />
      {shown < total && (
        <Button variant="outline" size="sm" disabled={busy} onClick={() => onSet(true)}>
          <Eye className="size-3.5" /> Show all
        </Button>
      )}
      {shown > 0 && (
        <Button variant="outline" size="sm" disabled={busy} onClick={() => onSet(false)}>
          <Lock className="size-3.5" /> Hide all
        </Button>
      )}
    </div>
  );
}

/** One paper's questions, each with its own switch for solution and video. */
function QuestionLocks({
  paper,
  busy,
  onSet,
}: {
  paper: LockPaper;
  busy: string;
  onSet: (paperKey: string, kind: Kind, visible: boolean, numbers?: number[]) => Promise<boolean>;
}) {
  const [rows, setRows] = useState<LockQuestion[] | null>(null);
  const [error, setError] = useState("");
  const { paperKey, solutionsShown, videosShown } = paper;

  // Read again whenever the paper's counts move, so a paper-level change shows here too.
  useEffect(() => {
    let alive = true;
    getLockQuestions(paperKey).then(
      (r) => alive && setRows(r),
      (e: Error) => alive && setError(e.message),
    );
    return () => {
      alive = false;
    };
  }, [paperKey, solutionsShown, videosShown]);

  if (error) return <p className="p-4 text-[15px] font-semibold text-bad">{error}</p>;
  if (!rows) return <p className="p-4 text-ink-muted">Loading questions…</p>;

  return (
    <div className="px-4 py-3 md:pl-14">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Question</TableHead>
            <TableHead className="text-right">Marks</TableHead>
            <TableHead>Topics</TableHead>
            <TableHead>Worked solution</TableHead>
            <TableHead>Video</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((q) => (
            <TableRow key={q.number} className="hover:bg-page/60">
              <TableCell className="font-code font-semibold text-ink">Q{q.number}</TableCell>
              <TableCell className="text-right font-code">{q.marks}</TableCell>
              <TableCell className="max-w-[280px] truncate text-ink-muted">{q.topics.join(" · ") || "—"}</TableCell>
              <TableCell>
                <QuestionSwitch
                  has={q.hasSolution}
                  visible={q.solutionVisible}
                  busy={busy === `${paperKey}|solution|${q.number}`}
                  label={`worked solution of question ${q.number}`}
                  onSet={(v) => void onSet(paperKey, "solution", v, [q.number])}
                />
              </TableCell>
              <TableCell>
                <QuestionSwitch
                  has={q.hasVideo}
                  visible={q.videoVisible}
                  busy={busy === `${paperKey}|video|${q.number}`}
                  label={`video of question ${q.number}`}
                  onSet={(v) => void onSet(paperKey, "video", v, [q.number])}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** A two-state button: Hidden (locked) or Shown. Nothing to lock is a dash. */
function QuestionSwitch({
  has,
  visible,
  busy,
  label,
  onSet,
}: {
  has: boolean;
  visible: boolean;
  busy: boolean;
  label: string;
  onSet: (v: boolean) => void;
}) {
  if (!has) return <span className="text-ink-muted">—</span>;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={visible}
      aria-label={`Show the ${label}`}
      disabled={busy}
      onClick={() => onSet(!visible)}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors disabled:opacity-50",
        visible ? "bg-ok/15 text-ok hover:bg-ok/25" : "bg-chip text-ink-muted hover:bg-chip-edge/40",
      )}
    >
      {visible ? <Eye className="size-3.5" /> : <Lock className="size-3.5" />}
      {visible ? "Shown" : "Hidden"}
    </button>
  );
}
