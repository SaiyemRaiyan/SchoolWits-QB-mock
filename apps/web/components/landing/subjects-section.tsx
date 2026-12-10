"use client";

import Link from "next/link";

import { Code } from "@/components/ds/chip";
import { PressLink } from "@/components/ds/press-button";

import { useLandingData } from "./landing-data";
import { KineticText, Reveal } from "./motion";

/**
 * Section 4: what is in the bank, straight from it. Subjects are grouped by
 * qualification and named with their code.
 */
export function SubjectsSection() {
  const { groups, ready, failed } = useLandingData();

  return (
    <section className="relative bg-page py-24 md:py-32">
      <div className="relative mx-auto max-w-6xl px-4 md:px-6">
        <KineticText
          text="Every subject, by its code"
          className="text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-ink md:text-6xl"
        />
        <Reveal>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-muted">
            “Physics” alone is ambiguous: it could be 5054, 0625 or 9702. Pick by code and you get the right
            papers, every year and session we hold.
          </p>
        </Reveal>

        <div className="mt-12 space-y-10">
          {!ready && !failed && <div className="h-40 animate-pulse rounded-2xl bg-chip" />}
          {groups.map((g, gi) => (
            <div key={g.qualification}>
              <Reveal delay={gi * 0.05}>
                <h3 className="flex items-baseline gap-3 text-xl font-semibold text-ink">
                  {g.qualification}
                  <span className="text-sm font-medium text-ink-muted">{g.paperCount} paper{g.paperCount === 1 ? "" : "s"}</span>
                </h3>
              </Reveal>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {g.subjects
                  .filter((s) => s.paperCount > 0)
                  .map((s, i) => (
                    <Reveal key={s.code} delay={0.04 * i}>
                      <Link
                        href={`/browse?code=${encodeURIComponent(s.code)}`}
                        className="group flex h-full items-center gap-4 rounded-2xl border border-line bg-page p-5 transition-colors hover:border-edge hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand"
                      >
                        <Code className="text-2xl text-brand">{s.code}</Code>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-ink">{s.title}</span>
                          <span className="text-sm text-ink-muted">{s.paperCount} paper{s.paperCount === 1 ? "" : "s"}</span>
                        </span>
                        <span className="text-xl text-brand transition-transform group-hover:translate-x-1" aria-hidden="true">
                          →
                        </span>
                      </Link>
                    </Reveal>
                  ))}
              </div>
            </div>
          ))}
        </div>

        <Reveal className="mt-12">
          <PressLink href="/browse" size="lg">
            Browse every paper
          </PressLink>
        </Reveal>
      </div>
    </section>
  );
}
