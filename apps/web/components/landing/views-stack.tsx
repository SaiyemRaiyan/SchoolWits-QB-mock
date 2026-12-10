"use client";

import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, type ReactNode } from "react";

import { Code } from "@/components/ds/chip";
import { PressLink } from "@/components/ds/press-button";
import { cn } from "@/lib/utils";

import { KineticText } from "./motion";
import { MarkSchemeSheet, QuestionSheet, SolutionSheet } from "./paper-sheets";

type View = {
  n: string;
  label: string;
  title: string;
  body: string;
  cta: { href: string; label: string };
  sheet: ReactNode;
  tone: string;
};

const VIEWS: View[] = [
  {
    n: "01",
    label: "Question",
    title: "Read the question, not a scan.",
    body: "Clean text at a size you choose, with the figures where the paper puts them. Every part shows its marks, so you know how much to write.",
    cta: { href: "/browse", label: "Open a paper" },
    sheet: <QuestionSheet />,
    tone: "bg-page border-line",
  },
  {
    n: "02",
    label: "Mark scheme",
    title: "Check every mark point.",
    body: "The examiner's points, in Cambridge's own semicolon style, under the question they belong to. See exactly where the marks come from.",
    cta: { href: "/browse", label: "See a mark scheme" },
    sheet: <MarkSchemeSheet />,
    tone: "bg-brand-tint border-chip-edge",
  },
  {
    n: "03",
    label: "Worked solution",
    title: "Then see how it is done.",
    body: "Step by step, from the data to the answer, and a video on the questions that need one.",
    cta: { href: "/browse", label: "Try a worked solution" },
    sheet: <SolutionSheet />,
    tone: "bg-brand border-brand text-white",
  },
];

/**
 * Section 3: the three views as cards that slide up over one another. Each
 * card sticks a little lower than the one before, and the ones underneath
 * shrink back as the next arrives, so the stack builds as you scroll.
 */
export function ViewsStack() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  return (
    <section className="bg-page py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <p className="text-[13px] font-semibold tracking-wide text-brand uppercase">One question, three views</p>
        <KineticText
          text="Question, mark scheme, worked solution. One tap apart."
          className="mt-4 max-w-3xl text-4xl leading-[1.08] font-extrabold tracking-[-0.03em] text-ink md:text-6xl"
        />

        <div ref={ref} className="mt-14 space-y-6 pb-[8vh]">
          {VIEWS.map((v, i) => (
            <Card key={v.n} view={v} index={i} count={VIEWS.length} progress={scrollYProgress} still={!!reduce} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Card({
  view,
  index,
  count,
  progress,
  still,
}: {
  view: View;
  index: number;
  count: number;
  progress: MotionValue<number>;
  still: boolean;
}) {
  // Each card shrinks a little more for every card that lands on it.
  const start = index / count;
  const scale = useTransform(progress, [start, 1], [1, 1 - (count - 1 - index) * 0.04]);
  const dark = view.tone.includes("text-white");

  return (
    <div className="sticky" style={{ top: `calc(84px + ${index * 28}px)` }}>
      <motion.article
        style={still ? undefined : { scale, transformOrigin: "50% 0%" }}
        className={cn(
          "grid min-h-[480px] items-center gap-8 rounded-[28px] border p-6 sm:p-10 md:grid-cols-2 md:gap-12 md:p-14",
          view.tone,
        )}
      >
        <div>
          <p className={cn("flex items-center gap-3 text-[15px] font-semibold", dark ? "text-white/80" : "text-brand")}>
            <Code>{view.n}</Code>
            <span>{view.label}</span>
          </p>
          <h3 className={cn("mt-4 text-3xl leading-tight font-extrabold tracking-[-0.025em] md:text-[44px]", dark ? "text-white" : "text-ink")}>
            {view.title}
          </h3>
          <p className={cn("mt-4 max-w-md text-lg leading-relaxed", dark ? "text-white/80" : "text-ink-muted")}>{view.body}</p>
          <PressLink
            href={view.cta.href}
            variant={dark ? "secondary" : "primary"}
            className={cn("mt-8", dark && "bg-white")}
          >
            {view.cta.label}
          </PressLink>
        </div>
        <motion.div
          initial={still ? false : { opacity: 0, y: 40, rotate: 2 }}
          whileInView={{ opacity: 1, y: 0, rotate: index % 2 ? -1.5 : 1.5 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-[420px]"
        >
          {view.sheet}
        </motion.div>
      </motion.article>
    </div>
  );
}
