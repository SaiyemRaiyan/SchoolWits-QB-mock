"use client";

import { Search, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";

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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Paper } from "@/lib/api";

type ExistingPapersProps = { papers: Paper[]; onDelete: (paperKey: string) => Promise<void> };

const ANY = "__any";

/**
 * Every paper in the bank, with the filters an admin needs to find one fast:
 * a search box, and subject, session and year. A paper can be deleted from any
 * filtered view, so cleaning up a bad upload never means scrolling a long list.
 */
export function ExistingPapers({ papers, onDelete }: ExistingPapersProps) {
  const [pending, setPending] = useState<Paper | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");
  const [session, setSession] = useState("");
  const [year, setYear] = useState("");

  const subjects = useMemo(() => uniq(papers.map((p) => p.subject)), [papers]);
  const sessions = useMemo(() => uniq(papers.map((p) => p.session)), [papers]);
  const years = useMemo(
    () => uniq(papers.map((p) => String(p.year))).sort((a, b) => Number(b) - Number(a)),
    [papers],
  );

  const shown = useMemo(() => {
    const needle = text.trim().toLowerCase();
    return papers
      .filter(
        (p) =>
          (!subject || p.subject === subject) &&
          (!session || p.session === session) &&
          (!year || String(p.year) === year) &&
          (!needle ||
            `${p.label} ${p.subject} ${p.session} ${p.year} paper ${p.paper} variant ${p.variant}`
              .toLowerCase()
              .includes(needle)),
      )
      .sort((a, b) => b.year - a.year || a.label.localeCompare(b.label));
  }, [papers, text, subject, session, year]);

  const filtered = Boolean(text.trim() || subject || session || year);
  const clear = () => {
    setText("");
    setSubject("");
    setSession("");
    setYear("");
  };

  return (
    <div className="overflow-hidden rounded-[16px] border border-line bg-page text-ink">
      <header className="px-5 py-4 sm:px-6">
        <h2 className="text-xl font-semibold">Papers already in the bank</h2>
        <p className="text-[15px] text-ink-muted">
          Find a paper with the filters, then delete it. Deleting removes every question it
          contributed.
        </p>
      </header>

      <div className="grid gap-3 border-y border-line bg-brand-tint p-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search a paper, e.g. 5054 or 2016"
            aria-label="Search papers"
            className="h-10 bg-page pl-9"
          />
        </div>
        <ListFilter label="Subject" value={subject} options={subjects} onChange={setSubject} />
        <ListFilter label="Session" value={session} options={sessions} onChange={setSession} />
        <ListFilter label="Year" value={year} options={years} onChange={setYear} />
        <Button variant="outline" onClick={clear} disabled={!filtered} className="h-10">
          <X className="size-3.5" />
          Clear
        </Button>
      </div>

      <p className="px-5 pt-3 text-sm text-ink-muted sm:px-6" role="status">
        {papers.length === 0
          ? "Nothing uploaded yet."
          : `Showing ${shown.length} of ${papers.length} paper${papers.length === 1 ? "" : "s"}`}
      </p>

      {papers.length > 0 && shown.length === 0 ? (
        <p className="m-4 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground sm:mx-6">
          No paper matches those filters.
        </p>
      ) : (
        <div className="px-2 pb-4 sm:px-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Paper</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Component</TableHead>
                <TableHead>Session</TableHead>
                <TableHead className="w-24 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((p) => (
                <TableRow key={p.paperKey}>
                  <TableCell className="font-code font-semibold text-ink">{p.label}</TableCell>
                  <TableCell className="text-ink-muted">{p.subject}</TableCell>
                  <TableCell className="text-ink-muted">
                    Paper {p.paper} · Variant {p.variant}
                  </TableCell>
                  <TableCell className="text-ink-muted">
                    {p.session} {p.year}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="destructive"
                      size="sm"
                      aria-label={`Delete ${p.label}`}
                      onClick={() => {
                        setError("");
                        setPending(p);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                      <span className="hidden sm:inline">Delete</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <AlertDialog open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {pending?.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              Every question from this paper goes too, and disappears from search and from any
              module that used it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!pending) return;
                try {
                  await onDelete(pending.paperKey);
                  setPending(null);
                } catch (err) {
                  // Without this a refused delete left the dialog open and silent.
                  setError((err as Error).message || "The paper could not be deleted.");
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ListFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const items = { [ANY]: `Any ${label.toLowerCase()}`, ...Object.fromEntries(options.map((o) => [o, o])) };
  return (
    <Select items={items} value={value || ANY} onValueChange={(next) => onChange(next === ANY ? "" : String(next))}>
      <SelectTrigger aria-label={label} className="h-10 w-full bg-page">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>Any {label.toLowerCase()}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function uniq(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
