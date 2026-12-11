"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from "react";

import { AdminHeader } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  addSyllabus,
  deleteSyllabus,
  getAdminSyllabuses,
  updateSyllabus,
  type AdminSyllabus,
  type MissingSyllabus,
  type SyllabusInput,
} from "@/lib/api";
import { subjectForCode } from "@/config/subjects";
import { cn } from "@/lib/utils";

const EMPTY: SyllabusInput = { code: "", title: "", qualification: "", board: "Cambridge", sortOrder: 0 };
const STARTER_QUALIFICATIONS = ["O Level", "IGCSE", "IGCSE (9-1)", "AS & A Level"];

type Errors = Partial<Record<keyof SyllabusInput, string>>;

/** The same rules the API applies, so most mistakes show before a save. */
function check(s: SyllabusInput): Errors {
  const e: Errors = {};
  if (!/^[0-9]{4}$/.test(s.code.trim())) e.code = "A syllabus code is four digits, e.g. 5054.";
  if (!s.title.trim()) e.title = "Give the subject a name.";
  else if (s.title.trim().length > 100) e.title = "The name is over 100 characters.";
  if (!s.qualification.trim()) e.qualification = "Choose a qualification, e.g. O Level or IGCSE.";
  if (!s.board.trim()) e.board = "Give the exam board.";
  if (!Number.isInteger(s.sortOrder) || s.sortOrder < 0 || s.sortOrder > 9999) e.sortOrder = "A whole number from 0 to 9999.";
  return e;
}

/**
 * The subject catalogue: every syllabus code Browse lists, under its
 * qualification. Add a code before its first paper is uploaded, or from
 * the list of codes the bank already has without a subject.
 */
export function SubjectsClient() {
  const [data, setData] = useState<{ syllabuses: AdminSyllabus[]; missing: MissingSyllabus[] } | null>(null);
  const [draft, setDraft] = useState<SyllabusInput>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const formId = useId();

  const load = useCallback(
    () => getAdminSyllabuses().then(setData, (e: Error) => setMessage({ kind: "error", text: e.message })),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const qualifications = useMemo(
    () => [...new Set([...STARTER_QUALIFICATIONS, ...(data?.syllabuses ?? []).map((s) => s.qualification)])].sort(),
    [data],
  );
  const groups = useMemo(() => {
    const map = new Map<string, AdminSyllabus[]>();
    for (const s of data?.syllabuses ?? []) {
      const key = `${s.board} · ${s.qualification}`;
      map.set(key, [...(map.get(key) ?? []), s]);
    }
    return [...map.entries()];
  }, [data]);

  const set = <K extends keyof SyllabusInput>(key: K, value: SyllabusInput[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const startEdit = (s: AdminSyllabus) => {
    setEditing(s.code);
    setDraft({ code: s.code, title: s.title, qualification: s.qualification, board: s.board, sortOrder: s.sortOrder });
    setErrors({});
    setMessage(null);
    document.getElementById(formId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const startAdd = (m?: MissingSyllabus) => {
    setEditing(null);
    setDraft(m ? { ...EMPTY, code: m.code, title: subjectForCode(m.code).replace(/^(IGCSE \(9-1\)|IGCSE|A Level) /, "") || m.subject } : EMPTY);
    setErrors({});
    setMessage(null);
    document.getElementById(formId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = check(draft);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setMessage(null);
    try {
      const clean = { ...draft, code: draft.code.trim(), title: draft.title.trim(), qualification: draft.qualification.trim(), board: draft.board.trim() };
      const saved = editing ? await updateSyllabus(clean) : await addSyllabus(clean);
      setMessage({ kind: "ok", text: `${saved.code} ${saved.title} is saved under ${saved.qualification}.` });
      setEditing(null);
      setDraft(EMPTY);
      await load();
    } catch (err) {
      setMessage({ kind: "error", text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (code: string) => {
    if (confirming !== code) {
      setConfirming(code);
      return;
    }
    setConfirming(null);
    setMessage(null);
    try {
      await deleteSyllabus(code);
      setMessage({ kind: "ok", text: `${code} is removed from the catalogue.` });
      if (editing === code) {
        setEditing(null);
        setDraft(EMPTY);
      }
      await load();
    } catch (err) {
      setMessage({ kind: "error", text: (err as Error).message });
    }
  };

  return (
    <div className="max-w-6xl">
      <AdminHeader
        title="Subjects"
        description="The syllabus codes Browse lists, under their qualification. Add a code before its first paper goes up, so its papers have a subject to sit under."
      />

      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={cn(
            "mb-6 rounded-[12px] px-4 py-3 text-[15px] font-semibold",
            message.kind === "error" ? "bg-bad/10 text-bad" : "bg-ok/10 text-ok",
          )}
        >
          {message.text}
        </p>
      )}

      {data && data.missing.length > 0 && (
        <Card className="mb-6 ring-line">
          <CardContent className="grid gap-3">
            <h2 className="text-lg font-semibold text-ink">Codes in the bank without a subject</h2>
            <p className="text-[15px] text-ink-muted">These papers are saved, but Browse has nowhere to list them until their code is added.</p>
            <div className="flex flex-wrap gap-2">
              {data.missing.map((m) => (
                <Button key={m.code} variant="outline" onClick={() => startAdd(m)}>
                  <Plus className="size-4" aria-hidden />
                  {m.code} · {m.subject} ({m.papers})
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card id={formId} className="mb-6 scroll-mt-24 ring-line">
        <CardContent>
          <form onSubmit={submit} noValidate className="grid gap-4">
            <h2 className="text-lg font-semibold text-ink">{editing ? `Edit ${editing}` : "Add a subject"}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)_10rem_7rem]">
              <Field label="Code" error={errors.code}>
                <Input
                  value={draft.code}
                  onChange={(e) => set("code", e.target.value)}
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="5054"
                  disabled={Boolean(editing)}
                  className="font-code"
                />
              </Field>
              <Field label="Name" error={errors.title}>
                <Input value={draft.title} onChange={(e) => set("title", e.target.value)} placeholder="Physics" maxLength={100} />
              </Field>
              <Field label="Qualification" error={errors.qualification}>
                <Input
                  value={draft.qualification}
                  onChange={(e) => set("qualification", e.target.value)}
                  list={`${formId}-quals`}
                  placeholder="O Level"
                  maxLength={60}
                />
                <datalist id={`${formId}-quals`}>
                  {qualifications.map((q) => (
                    <option key={q} value={q} />
                  ))}
                </datalist>
              </Field>
              <Field label="Board" error={errors.board}>
                <Input value={draft.board} onChange={(e) => set("board", e.target.value)} maxLength={60} />
              </Field>
              <Field label="Order" error={errors.sortOrder}>
                <Input
                  type="number"
                  min={0}
                  max={9999}
                  value={Number.isNaN(draft.sortOrder) ? "" : draft.sortOrder}
                  onChange={(e) => set("sortOrder", e.target.value === "" ? 0 : Number(e.target.value))}
                />
              </Field>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving" : editing ? "Save changes" : "Add subject"}
              </Button>
              {(editing || draft !== EMPTY) && (
                <Button type="button" variant="ghost" onClick={() => startAdd()}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {!data ? (
        <div className="h-64 animate-pulse rounded-[16px] bg-chip" aria-busy="true" />
      ) : (
        <div className="grid gap-6">
          {groups.map(([group, rows]) => (
            <Card key={group} className="ring-line">
              <CardContent className="grid gap-3">
                <h2 className="text-lg font-semibold text-ink">
                  {group} <span className="text-[15px] font-normal text-ink-muted">{rows.length}</span>
                </h2>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-20">Code</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="w-20 text-right">Order</TableHead>
                      <TableHead className="w-24 text-right">Papers</TableHead>
                      <TableHead className="w-48" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((s) => (
                      <TableRow key={s.code}>
                        <TableCell className="font-code text-brand">{s.code}</TableCell>
                        <TableCell className="font-semibold text-ink">{s.title}</TableCell>
                        <TableCell className="text-right tabular-nums text-ink-muted">{s.sortOrder}</TableCell>
                        <TableCell className="text-right tabular-nums">{s.paperCount}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => startEdit(s)}>
                              <Pencil className="size-4" aria-hidden />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={s.paperCount > 0}
                              title={s.paperCount > 0 ? "Papers use this code" : undefined}
                              onClick={() => void remove(s.code)}
                              onBlur={() => setConfirming((c) => (c === s.code ? null : c))}
                              className={cn(confirming === s.code && "text-bad")}
                            >
                              <Trash2 className="size-4" aria-hidden />
                              {confirming === s.code ? "Confirm" : "Delete"}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ))}
          {groups.length === 0 && <p className="text-[15px] text-ink-muted">No subjects yet. Add the first one above.</p>}
        </div>
      )}
    </div>
  );
}

/** A labelled field; the label wraps the input, so a click on it focuses it. */
function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="grid content-start gap-1.5">
      <span className="text-sm font-semibold text-ink-muted">{label}</span>
      {children}
      {error && <span className="text-sm text-bad">{error}</span>}
    </label>
  );
}
