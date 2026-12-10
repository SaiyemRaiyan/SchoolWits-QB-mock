"use client";

import { ReactLenis } from "lenis/react";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

import "lenis/dist/lenis.css";

/** The landing page's eases: fast out, soft landing. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * Smooth scrolling and motion settings for the landing page only. Anyone
 * who asked their system for less motion gets native scrolling and no
 * movement: motion is decoration here, never information.
 */
export function LandingMotion({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <MotionConfig reducedMotion="user">
      {!reduce && <ReactLenis root options={{ lerp: 0.11, wheelMultiplier: 1 }} />}
      {children}
    </MotionConfig>
  );
}

/**
 * Text that rises into place word by word, each word from behind its own
 * mask. `as` keeps the real heading level; a screen reader gets the plain
 * sentence, not the animated pieces.
 */
export function KineticText({
  text,
  as: Tag = "h2",
  className,
  delay = 0,
  stagger = 0.05,
  inView = true,
}: {
  text: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  delay?: number;
  stagger?: number;
  /** Start when scrolled into view; false starts on load. */
  inView?: boolean;
}) {
  const words = text.split(" ");
  const trigger = inView
    ? { initial: "hidden", whileInView: "shown", viewport: { once: true, amount: 0.6 } }
    : { initial: "hidden", animate: "shown" };
  return (
    <Tag className={className}>
      <span className="sr-only">{text}</span>
      <motion.span className="inline" aria-hidden="true" {...trigger} transition={{ staggerChildren: stagger, delayChildren: delay }}>
        {words.map((w, i) => (
          // The plain space after each mask is where a long line may wrap.
          <span key={i}>
            <span className="inline-block overflow-hidden pb-[0.12em] align-bottom">
              <motion.span
                className="inline-block"
                variants={{ hidden: { y: "105%" }, shown: { y: "0%" } }}
                transition={{ duration: 0.8, ease: EASE_OUT }}
              >
                {w}
              </motion.span>
            </span>
            {i < words.length - 1 ? " " : ""}
          </span>
        ))}
      </motion.span>
    </Tag>
  );
}

/** Fades and lifts its children in once they scroll into view. */
export function Reveal({ children, className, delay = 0, y = 24 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.7, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}
