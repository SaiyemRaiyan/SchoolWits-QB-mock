"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { useRef } from "react";

import { Code } from "@/components/ds/chip";
import { PressLink } from "@/components/ds/press-button";

import { useLandingData } from "./landing-data";
import { KineticText, Reveal } from "./motion";

/**
 * Section 4: what is in the bank, straight from it. Subjects are grouped by
 * qualification and named with their code. Behind them, the codes drift
 * sideways as the page scrolls, in opposite directions per row.
 */
export function SubjectsSection() {
  const { groups, ready, failed } = useLandingData();
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const left = useTransform(scrollYProgress, [0, 1], ["0%", "-30%"]);
  const right = useTransform(scrollYProgress, [0, 1], ["-30%", "0%"]);

  const codes = groups.flatMap((g) => g.subjects.filter((s) => s.paperCount > 0).map((s) => s.code));
  const band = codes.length ? Array.from({ length: 6 }, () => codes).flat().join("  ") : "";

  return (
    <section ref={ref} className="relative overflow-hidden bg-page py-24 md:py-32">
      {band && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-10 space-y-2 font-code text-[72px] leading-none font-semibold whitespace-nowrap text-chip select-none md:text-[120px]">
          <motion.div style={reduce ? undefined : { x: left }}>{band}</motion.div>
          <motion.div style={reduce ? undefined : { x: right }}>{band}</motion.div>
        </div>
      )}

      <div className="relative mx-auto max-w-6xl px-4 md:px-6">
        <p className="text-[13px] font-semibold tracking-wide text-brand uppercase">What we have</p>
        <KineticText
          text="Every subject, by its code."
          className="mt-4 text-4xl leading-[1.08] font-extrabold tracking-[-0.03em] text-ink md:text-6xl"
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
                <h3 className="flex items-baseline gap-3 text-xl font-bold text-ink">
                  {g.qualification}
                  <span className="text-sm font-medium text-ink-muted">{g.paperCount} papers</span>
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
                          <span className="text-sm text-ink-muted">{s.paperCount} papers</span>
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
