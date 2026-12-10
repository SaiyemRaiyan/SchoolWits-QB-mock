"use client";

import Link from "next/link";

import { Chip, Code } from "@/components/ds/chip";
import type { Paper } from "@/lib/api";
import { byNewest, componentCode, paperHref, sessionLabel } from "@/lib/paper-format";
import { cn } from "@/lib/utils";

export const FACETS = ["year", "session", "paper"] as const;
export type Facet = (typeof FACETS)[number];
export type Selection = Record<Facet, string[]>;

const FACET_LABEL: Record<Facet, string> = { year: "Year", session: "Session", paper: "Paper" };

export function matchesSelection(p: Pick<Paper, Facet>, sel: Selection, skip?: Facet): boolean {
  return FACETS.every((f) => f === skip || !sel[f].length || sel[f].includes(String(p[f])));
}

export type FacetOption = { value: string; count: number };

/**
 * Options per filter with live counts: how many papers you would get by
 * adding that value, given the other filters. A value inside its own filter
 * is OR, so choosing 2024 never hides 2023's count. Zero means disabled.
 */
export function facetOptions(papers: Paper[], sel: Selection): Record<Facet, FacetOption[]> {
  const out = {} as Record<Facet, FacetOption[]>;
  for (const f of FACETS) {
    const values = [...new Set(papers.map((p) => String(p[f])))];
    values.sort(f === "year" ? (a, b) => Number(b) - Number(a) : (a, b) => a.localeCompare(b, undefined, { numeric: true }));
    out[f] = values.map((value) => ({
      value,
      count: papers.filter((p) => String(p[f]) === value && matchesSelection(p, sel, f)).length,
    }));
  }
  return out;
}

/**
 * The filters as chip groups. On a wide screen they stack in the side
 * column; on a phone each group is one row that scrolls sideways.
 */
export function FacetFilters({
  options,
  selection,
  onToggle,
  layout,
}: {
  options: Record<Facet, FacetOption[]>;
  selection: Selection;
  onToggle: (facet: Facet, value: string) => void;
  layout: "column" | "rows";
}) {
  return (
    <div className={cn("grid", layout === "column" ? "gap-6" : "gap-3")}>
      {FACETS.filter((f) => options[f].length > 1 || selection[f].length).map((f) => (
        <div key={f} role="group" aria-label={FACET_LABEL[f]}>
          <p className={cn("text-sm font-semibold text-ink-muted", layout === "rows" && "sr-only")}>{FACET_LABEL[f]}</p>
          <div
            className={cn(
              "flex gap-2",
              layout === "column" ? "mt-2 flex-wrap" : "-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none]",
            )}
          >
            {options[f].map((o) => {
              const on = selection[f].includes(o.value);
              return (
                <Chip
                  key={o.value}
                  selected={on}
                  disabled={!on && o.count === 0}
                  onClick={() => onToggle(f, o.value)}
                  className="shrink-0"
                >
                  {f === "paper" ? `Paper ${o.value}` : o.value}
                  <span className={cn("font-code text-xs", on ? "text-ink" : "text-ink-muted")}>{o.count}</span>
                </Chip>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Papers grouped by sitting (session and year), then by paper number, each
 * variant a button straight into the viewer.
 */
export function PaperGroups({ papers }: { papers: Paper[] }) {
  const sorted = [...papers].sort(byNewest);
  const sittings: { label: string; rows: { paper: string; variants: Paper[] }[] }[] = [];
  for (const p of sorted) {
    const label = sessionLabel(p);
    let sitting = sittings.at(-1);
    if (!sitting || sitting.label !== label) sittings.push((sitting = { label, rows: [] }));
    let row = sitting.rows.find((r) => r.paper === p.paper);
    if (!row) sitting.rows.push((row = { paper: p.paper, variants: [] }));
    row.variants.push(p);
  }

  return (
    <div className="grid gap-8">
      {sittings.map((s) => (
        <section key={s.label} aria-label={s.label}>
          <h3 className="text-lg font-bold text-ink">{s.label}</h3>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {s.rows.map((r) => (
              <li key={r.paper} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <span className="w-24 shrink-0 pl-4 text-[16px] font-semibold text-ink">Paper {r.paper}</span>
                <span className="flex flex-wrap gap-2">
                  {r.variants.map((v) => (
                    <Link
                      key={v.paperKey}
                      href={paperHref(v.paperKey)}
                      aria-label={`Paper ${v.paper} variant ${v.variant}, ${s.label}`}
                      className="flex h-14 min-w-[88px] flex-col items-center justify-center rounded-[10px] bg-chip px-3 hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <Code className="text-[14px] text-ink">
                        {v.subjectCode}/{componentCode(v)}
                      </Code>
                      <span className="text-xs text-ink-muted">Variant {v.variant || "–"}</span>
                    </Link>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
