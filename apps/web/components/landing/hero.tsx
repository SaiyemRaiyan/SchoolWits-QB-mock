"use client";

import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Chip, Code } from "@/components/ds/chip";
import { PressLink } from "@/components/ds/press-button";

import { useLandingData } from "./landing-data";
import { EASE_OUT, KineticText } from "./motion";
import { PaperStack } from "./paper-stack";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-16 md:px-6 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pt-20 lg:pb-24">
        <div>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
            className="inline-flex h-8 items-center rounded-full bg-chip px-3 text-[13px] font-semibold text-brand"
          >
            Cambridge O Level · IGCSE · A Level
          </motion.p>

          <h1 className="mt-5 text-[44px] leading-[1.02] font-extrabold tracking-[-0.035em] text-ink sm:text-6xl lg:text-[72px]">
            <KineticText as="span" inView={false} delay={0.1} text="Every past paper." className="block" />
            <KineticText as="span" inView={false} delay={0.3} text="Every mark scheme." className="block" />
            <span className="relative inline-block">
              <KineticText as="span" inView={false} delay={0.5} text="Worked out." className="block text-brand" />
              <InkUnderline />
            </span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.75 }}
            className="mt-6 max-w-[520px] text-lg leading-relaxed text-ink-muted"
          >
            Cambridge questions as clean text you can search, filter and read on any screen, with the mark
            scheme and a worked solution one tap away.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.9 }}
          >
            <SubjectPicker />
            <Stats />
          </motion.div>
        </div>

        <PaperStack />
      </div>
    </section>
  );
}

/** A marker-yellow ink stroke that draws itself under "Worked out." */
function InkUnderline() {
  return (
    <svg
      className="pointer-events-none absolute -bottom-1 left-0 -z-10 h-[0.42em] w-full"
      viewBox="0 0 300 24"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <motion.path
        d="M4 16 C 60 6, 140 4, 296 12"
        stroke="var(--marker)"
        strokeWidth="14"
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: EASE_OUT, delay: 1.05 }}
      />
    </svg>
  );
}

/**
 * Two taps to a paper list: qualification, then subject. Subjects are shown
 * with their code, because "Physics" alone is ambiguous (5054, 0625, 9702).
 */
function SubjectPicker() {
  const { groups, ready, failed } = useLandingData();
  const [picked, setPicked] = useState<string | null>(null);
  const group = groups.find((g) => g.qualification === picked) ?? groups[0];

  if (failed) {
    return (
      <div className="mt-8">
        <PressLink href="/browse" size="lg">
          Browse all papers
        </PressLink>
      </div>
    );
  }

  return (
    <div className="mt-8 rounded-2xl border border-line bg-page p-4 sm:p-5">
      <p className="text-[13px] font-semibold tracking-wide text-ink-muted uppercase">Start with your subject</p>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Qualification">
        {ready
          ? groups.map((g) => (
              <Chip key={g.qualification} selected={g === group} onClick={() => setPicked(g.qualification)}>
                {g.qualification}
              </Chip>
            ))
          : [0, 1, 2].map((i) => <span key={i} className="h-10 w-24 animate-pulse rounded-full bg-chip" />)}
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {ready && group
          ? group.subjects
              .filter((s) => s.paperCount > 0)
              .map((s) => (
                <Link
                  key={s.code}
                  href={`/browse?code=${encodeURIComponent(s.code)}`}
                  className="group flex h-14 items-center gap-3 rounded-xl border border-line px-4 transition-colors hover:border-edge hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <Code className="text-brand">{s.code}</Code>
                  <span className="min-w-0 flex-1 truncate font-semibold text-ink">{s.title}</span>
                  <span className="text-[13px] text-ink-muted tabular-nums">{s.paperCount}</span>
                  <span className="text-brand transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                    →
                  </span>
                </Link>
              ))
          : [0, 1].map((i) => <span key={i} className="h-14 animate-pulse rounded-xl bg-chip" />)}
      </div>
    </div>
  );
}

function Stats() {
  const { facets, subjectCount, ready } = useLandingData();
  const items = [
    { n: facets?.paperCount ?? 0, label: "past papers" },
    { n: facets?.questionCount ?? 0, label: "questions" },
    { n: subjectCount, label: "subjects" },
  ];
  return (
    <dl className="mt-6 flex gap-8">
      {items.map((s) => (
        <div key={s.label}>
          <dt className="sr-only">{s.label}</dt>
          <dd className="text-3xl font-extrabold tracking-tight text-ink tabular-nums">
            {ready ? <CountUp to={s.n} /> : "—"}
          </dd>
          <dd className="text-sm text-ink-muted">{s.label}</dd>
        </div>
      ))}
    </dl>
  );
}

function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const value = useMotionValue(0);
  const text = useTransform(value, (v) => Math.round(v).toLocaleString());
  useEffect(() => {
    if (!seen) return;
    const controls = animate(value, to, { duration: 1.4, ease: EASE_OUT });
    return () => controls.stop();
  }, [seen, to, value]);
  return <motion.span ref={ref}>{text}</motion.span>;
}
