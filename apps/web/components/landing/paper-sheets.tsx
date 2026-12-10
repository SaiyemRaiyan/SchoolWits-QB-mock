"use client";

import { motion } from "motion/react";

import { Code } from "@/components/ds/chip";
import { cn } from "@/lib/utils";

import { EASE_OUT } from "./motion";

/**
 * Illustrations of the three views, in the "exam paper" character: margin
 * question numbers, mono [marks] and codes, ink ticks (DESIGN.md, rule 9).
 * Sample content for the landing page only; the real thing is the bank.
 * Units use a narrow no-break space and powers use <sup> (question text rules).
 */

const NNBSP = " ";

function SheetHead({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between border-b border-line pb-3 text-[13px]", className)}>
      <span className="font-semibold">{label}</span>
      <Code className="text-ink-muted">5054/22/M/J/25</Code>
    </div>
  );
}

export function QuestionSheet({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-line bg-page p-5 text-ink", className)}>
      <SheetHead label="Physics · Question" />
      <div className="mt-4 grid grid-cols-[28px_1fr] gap-x-2">
        <span className="text-xl font-semibold leading-7 text-brand">3</span>
        <div className="text-[16px] leading-[1.55]">
          <p>
            A car starts from rest and accelerates uniformly to 24{NNBSP}m/s in 8.0{NNBSP}s.
          </p>
          <p className="mt-3 flex items-baseline justify-between gap-3">
            <span>
              <span className="font-semibold">(a)</span> Calculate the acceleration of the car.
            </span>
            <Code className="shrink-0 text-ink-muted">[2]</Code>
          </p>
          <div className="mt-3 space-y-3" aria-hidden="true">
            <div className="h-px bg-line" />
            <div className="h-px bg-line" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** An ink tick that draws itself when it scrolls into view. */
function Tick({ delay = 0 }: { delay?: number }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border-2 border-edge bg-page">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <motion.path
          d="M5 12.5l4.5 4.5L19 7"
          stroke="var(--brand)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45, ease: EASE_OUT, delay }}
        />
      </svg>
    </span>
  );
}

export function MarkSchemeSheet({ className }: { className?: string }) {
  const points = [
    <>
      <i>a</i> = (<i>v</i> − <i>u</i>) / <i>t</i> ;
    </>,
    <>
      = 3.0{NNBSP}m/s<sup>2</sup> ;
    </>,
  ];
  return (
    <div className={cn("rounded-2xl border border-line bg-page p-5 text-ink", className)}>
      <SheetHead label="Mark scheme" />
      <div className="mt-4 flex items-baseline justify-between text-[15px]">
        <span className="font-semibold">3(a)</span>
        <Code className="text-ink-muted">[2]</Code>
      </div>
      <ul className="mt-3 space-y-2.5">
        {points.map((p, i) => (
          <li key={i} className="flex items-center gap-3 text-[16px] leading-[1.55]">
            <Tick delay={0.3 + i * 0.25} />
            <span>{p}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SolutionSheet({ className }: { className?: string }) {
  const steps = [
    <>
      Starts from rest, so <i>u</i> = 0.
    </>,
    <>
      <i>a</i> = (24 − 0) / 8.0
    </>,
    <>
      <i>a</i> = 3.0{NNBSP}m/s<sup>2</sup>
    </>,
  ];
  return (
    <div className={cn("rounded-2xl border border-line bg-page p-5 text-ink", className)}>
      <SheetHead label="Worked solution" />
      <ol className="mt-4 space-y-2.5">
        {steps.map((s, i) => (
          <li key={i} className="grid grid-cols-[28px_1fr] items-baseline text-[16px] leading-[1.55]">
            <Code className="text-brand">{i + 1}</Code>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
