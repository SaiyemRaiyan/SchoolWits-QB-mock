/* =====================================================================
   How a paper is named and linked on the redesigned pages. One place, so
   Browse, the viewer and the history cards all say the same thing.
   ===================================================================== */
import type { Paper } from "@/lib/api";

type PaperLike = Pick<Paper, "paper" | "variant" | "session" | "year">;

/** "M/J 2025". */
export function sessionLabel(p: Pick<Paper, "session" | "year">): string {
  return `${p.session} ${p.year}`;
}

/** "Paper 1 · Variant 2". */
export function paperName(p: Pick<Paper, "paper" | "variant">): string {
  return p.variant ? `Paper ${p.paper} · Variant ${p.variant}` : `Paper ${p.paper}`;
}

/** "12": the paper and variant digits as the code prints them. */
export function componentCode(p: Pick<Paper, "paper" | "variant">): string {
  return `${p.paper}${p.variant}`;
}

/** "4037/22/M/J/25", as the paper's cover prints it. */
export function printedCode(p: Pick<Paper, "subjectCode" | "paper" | "variant" | "session" | "year">): string {
  return `${p.subjectCode}/${componentCode(p)}/${p.session}/${String(p.year).slice(-2)}`;
}

/** The viewer for one paper, optionally at one question. */
export function paperHref(paperKey: string, question?: number): string {
  const params = new URLSearchParams({ key: paperKey });
  if (question) params.set("n", String(question));
  return `/browse/paper?${params}`;
}

export function subjectHref(code: string): string {
  return `/browse?code=${encodeURIComponent(code)}`;
}

/** Newest first: year, then session (O/N after M/J after F/M), then paper and variant. */
const SESSION_ORDER = ["F/M", "M/J", "O/N"];
export function byNewest(a: PaperLike, b: PaperLike): number {
  return (
    b.year - a.year ||
    SESSION_ORDER.indexOf(b.session) - SESSION_ORDER.indexOf(a.session) ||
    a.paper.localeCompare(b.paper, undefined, { numeric: true }) ||
    a.variant.localeCompare(b.variant, undefined, { numeric: true })
  );
}

export type CodeJump =
  | { kind: "paper"; paper: Paper }
  | { kind: "subject"; code: string; paper?: string; variant?: string };

/**
 * Reads a typed paper code: "5054", "5054/42", "5054/42/M/J/25" or with
 * spaces instead of slashes. Returns where it leads, or null when it is
 * not a code at all. One matching paper opens it; several open the subject
 * with the paper chosen.
 */
export function readPaperCode(input: string, papers: Paper[]): CodeJump | null {
  const m = /^\s*(\d{4})(?:[\s/]+(\d)(\d)?(?:[\s/]+([FMO])\s*\/?\s*([MJN])(?:[\s/]+(\d{2,4}))?)?)?\s*$/i.exec(input);
  if (!m) return null;
  const [, code, paper, variant, s1, s2, year] = m;
  if (!papers.some((p) => p.subjectCode === code)) return null;

  const session = s1 && s2 ? `${s1.toUpperCase()}/${s2.toUpperCase()}` : undefined;
  const fullYear = year ? (year.length === 2 ? 2000 + Number(year) : Number(year)) : undefined;
  const fits = papers.filter(
    (p) =>
      p.subjectCode === code &&
      (!paper || p.paper === paper) &&
      (!variant || p.variant === variant) &&
      (!session || p.session === session) &&
      (!fullYear || p.year === fullYear),
  );
  if (paper && fits.length === 1) return { kind: "paper", paper: fits[0] };
  return { kind: "subject", code, paper, variant };
}
