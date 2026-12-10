"use client";

import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";

import { PressLink } from "@/components/ds/press-button";

const TEXT =
  "Most past papers are scanned PDFs. Ours are text. So you can search every question, filter by paper, year and session, and read it at a comfortable size on any screen.";

/**
 * Section 2: one sentence, pinned while it is read. Each word fills in as
 * the page scrolls past it, so the scroll itself paces the reading.
 */
export function Statement() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const words = TEXT.split(" ");
  const ctaOpacity = useTransform(scrollYProgress, [0.82, 0.95], [0, 1]);
  const ctaY = useTransform(scrollYProgress, [0.82, 0.95], [16, 0]);

  return (
    <section ref={ref} className="relative h-[260vh] bg-brand-tint" aria-label="Why School Wits">
      <div className="sticky top-0 flex h-svh items-center">
        <div className="mx-auto max-w-5xl px-4 md:px-6">
          <p className="text-[13px] font-semibold tracking-wide text-brand uppercase">Questions, not scans</p>
          <p className="mt-5 text-[30px] leading-[1.18] font-bold tracking-[-0.02em] text-ink sm:text-5xl lg:text-[56px]">
            <span className="sr-only">{TEXT}</span>
            <span aria-hidden="true">
              {words.map((w, i) => (
                <span key={i}>
                  {reduce ? (
                    w
                  ) : (
                    <Word progress={scrollYProgress} range={[(i / words.length) * 0.78, ((i + 1) / words.length) * 0.78]}>
                      {w}
                    </Word>
                  )}{" "}
                </span>
              ))}
            </span>
          </p>
          <motion.div className="mt-10" style={reduce ? undefined : { opacity: ctaOpacity, y: ctaY }}>
            <PressLink href="/browse" size="lg">
              Search the bank
            </PressLink>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function Word({ progress, range, children }: { progress: MotionValue<number>; range: [number, number]; children: string }) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  return <motion.span style={{ opacity }}>{children}</motion.span>;
}
