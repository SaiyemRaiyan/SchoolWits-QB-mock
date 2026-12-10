"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { AdminHeader } from "@/components/admin/admin-shell";
import { LockStatus } from "@/components/admin/lock-status";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getAllModules, getLockPapers, type LockPaper, type Module } from "@/lib/api";

/** The bank at a glance, and the way into each admin section. */
export function OverviewClient() {
  const [papers, setPapers] = useState<LockPaper[] | null>(null);
  const [modules, setModules] = useState<Module[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getLockPapers().then(setPapers, (e: Error) => setError(e.message));
    getAllModules().then(setModules, (e: Error) => setError(e.message));
  }, []);

  const totals = useMemo(() => {
    const t = { questions: 0, solutions: 0, solutionsShown: 0, videos: 0, videosShown: 0 };
    for (const p of papers ?? []) {
      t.questions += p.questions;
      t.solutions += p.solutions;
      t.solutionsShown += p.solutionsShown;
      t.videos += p.videos;
      t.videosShown += p.videosShown;
    }
    return t;
  }, [papers]);

  const bySubject = useMemo(() => {
    const map = new Map<string, { subject: string; papers: number; questions: number; solutions: number; solutionsShown: number }>();
    for (const p of papers ?? []) {
      const key = p.subjectCode ? `${p.subject} ${p.subjectCode}` : p.subject;
      const row = map.get(key) ?? { subject: key, papers: 0, questions: 0, solutions: 0, solutionsShown: 0 };
      row.papers += 1;
      row.questions += p.questions;
      row.solutions += p.solutions;
      row.solutionsShown += p.solutionsShown;
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => a.subject.localeCompare(b.subject));
  }, [papers]);

  const loading = papers === null;
  const num = (n: number) => (loading ? "…" : n.toLocaleString());

  return (
    <div className="max-w-6xl">
      <AdminHeader title="Overview" description="What is in the bank, and what students can see of it." />
      {error && <p className="mb-6 rounded-[12px] bg-bad/10 px-4 py-3 text-[15px] font-semibold text-bad">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Papers" value={num(papers?.length ?? 0)} href="/admin/uploads" action="Upload papers" />
        <Stat label="Questions" value={num(totals.questions)} href="/admin/uploads" action="See papers" />
        <Stat
          label="Worked solutions"
          value={num(totals.solutions)}
          href="/admin/locked"
          action="Manage locks"
          status={!loading && <LockStatus shown={totals.solutionsShown} total={totals.solutions} />}
        />
        <Stat
          label="Videos"
          value={num(totals.videos)}
          href="/admin/locked"
          action="Manage locks"
          status={!loading && <LockStatus shown={totals.videosShown} total={totals.videos} />}
        />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="ring-line">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-ink">By subject</CardTitle>
            <CardDescription className="text-ink-muted">Papers and questions per subject, and their worked solutions.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead className="text-right">Papers</TableHead>
                  <TableHead className="text-right">Questions</TableHead>
                  <TableHead>Worked solutions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bySubject.map((s) => (
                  <TableRow key={s.subject}>
                    <TableCell className="font-semibold text-ink">{s.subject}</TableCell>
                    <TableCell className="text-right font-code">{s.papers}</TableCell>
                    <TableCell className="text-right font-code">{s.questions}</TableCell>
                    <TableCell>
                      <LockStatus shown={s.solutionsShown} total={s.solutions} />
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && bySubject.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-ink-muted">
                      No papers yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="ring-line">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-ink">Modules</CardTitle>
            <CardDescription className="text-ink-muted">
              {modules === null ? "…" : `${modules.length} module${modules.length === 1 ? "" : "s"}`}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {(modules ?? []).slice(0, 6).map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 rounded-[10px] border border-line px-3 py-2">
                <span className="min-w-0 truncate text-[15px] font-semibold text-ink">{m.title}</span>
                <span className="shrink-0 font-code text-[13px] text-ink-muted">{m.questionUids.length} q</span>
              </div>
            ))}
            <Link href="/admin/modules" className="mt-2 inline-flex items-center gap-1 text-[15px] font-semibold text-brand">
              Build modules <ArrowRight className="size-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  href,
  action,
  status,
}: {
  label: string;
  value: string;
  href: string;
  action: string;
  status?: React.ReactNode;
}) {
  return (
    <Card className="ring-line">
      <CardContent className="grid gap-2">
        <p className="text-[15px] font-semibold text-ink-muted">{label}</p>
        <p className="text-[36px] leading-none font-semibold text-ink">{value}</p>
        <div className="min-h-7">{status}</div>
        <Link href={href} className="inline-flex items-center gap-1 text-[15px] font-semibold text-brand">
          {action} <ArrowRight className="size-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
