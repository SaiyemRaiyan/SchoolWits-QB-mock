import type { MetadataRoute } from "next";

import { API_URL } from "@/config/api";
import { SITE_URL } from "@/config/site";
import type { Module, Paper } from "@/lib/api";
import { paperHref, subjectHref } from "@/lib/paper-format";

// Written to out/sitemap.xml at build time (static export), so it lists the
// papers and modules in the bank on the day the site was built.
export const dynamic = "force-static";

/** The bank as the API has it, or nothing: a build must not fail on the API. */
async function read<T>(path: string): Promise<T[]> {
  try {
    const res = await fetch(`${API_URL}${path}`, { signal: AbortSignal.timeout(15_000) });
    return res.ok ? ((await res.json()) as T[]) : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [papers, modules] = await Promise.all([read<Paper>("/api/papers"), read<Module>("/api/modules")]);
  const now = new Date();
  const latest = papers.reduce((t, p) => Math.max(t, p.createdAt), 0);
  const url = (path: string) => `${SITE_URL}${path}`;

  // Each subject page, dated by its newest paper.
  const subjects = new Map<string, number>();
  for (const p of papers) {
    if (p.subjectCode) subjects.set(p.subjectCode, Math.max(subjects.get(p.subjectCode) ?? 0, p.createdAt));
  }

  return [
    { url: url("/"), lastModified: latest ? new Date(latest) : now, changeFrequency: "weekly", priority: 1 },
    { url: url("/browse"), lastModified: latest ? new Date(latest) : now, changeFrequency: "weekly", priority: 0.9 },
    { url: url("/modules"), lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    ...[...subjects].map(([code, at]) => ({
      url: url(subjectHref(code)),
      lastModified: new Date(at),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...papers.map((p) => ({
      url: url(paperHref(p.paperKey)),
      lastModified: new Date(p.createdAt),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...modules.map((m) => ({
      url: url(`/modules?module=${m.id}`),
      lastModified: new Date(m.createdAt),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}
