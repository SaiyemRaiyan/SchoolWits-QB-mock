"use client";

import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useRef } from "react";

import { EASE_OUT } from "./motion";
import { MarkSchemeSheet, QuestionSheet, SolutionSheet } from "./paper-sheets";

/**
 * The hero's 3D piece: the three views of one question as a stack of exam
 * sheets. It leans toward the pointer, and as the page scrolls the sheets
 * fan apart, so the stack reads as "one question, three views" before the
 * section below says it in words. CSS 3D only: no WebGL, nothing to load.
 */
export function PaperStack() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  // Pointer lean, sprung so it never jitters.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotY = useSpring(useTransform(px, [-1, 1], [-30, -14]), { stiffness: 120, damping: 18 });
  const rotX = useSpring(useTransform(py, [-1, 1], [24, 12]), { stiffness: 120, damping: 18 });

  // Fan out over the first screen of scrolling.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 40%", "end start"] });
  const fan = useSpring(scrollYProgress, { stiffness: 90, damping: 20 });
  const backY = useTransform(fan, [0, 1], [-36, -210]);
  const backZ = useTransform(fan, [0, 1], [-90, -220]);
  const midY = useTransform(fan, [0, 1], [-18, -100]);
  const midZ = useTransform(fan, [0, 1], [-45, -110]);
  const frontY = useTransform(fan, [0, 1], [0, 30]);

  function onPointerMove(e: React.PointerEvent) {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set(((e.clientX - r.left) / r.width) * 2 - 1);
    py.set(((e.clientY - r.top) / r.height) * 2 - 1);
  }

  const sheet = "absolute inset-x-0 top-0 shadow-[0_40px_60px_-36px_color-mix(in_srgb,var(--ink)_45%,transparent)]";

  return (
    <motion.div
      ref={ref}
      aria-hidden="true"
      onPointerMove={onPointerMove}
      onPointerLeave={() => {
        px.set(0);
        py.set(0);
      }}
      initial={{ opacity: 0, y: 60, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 1.1, ease: EASE_OUT, delay: 0.35 }}
      className="relative mx-auto h-[400px] w-full max-w-[440px] [perspective:1400px] sm:h-[480px] lg:max-w-[540px]"
    >
      <motion.div
        className="absolute inset-x-4 top-16 [transform-style:preserve-3d]"
        style={reduce ? { rotateX: 18, rotateY: -22, rotateZ: 4 } : { rotateX: rotX, rotateY: rotY, rotateZ: 4 }}
      >
        <motion.div className={sheet} style={reduce ? { y: -60, z: -120 } : { y: backY, z: backZ }}>
          <SolutionSheet />
        </motion.div>
        <motion.div className={sheet} style={reduce ? { y: -30, z: -60 } : { y: midY, z: midZ }}>
          <MarkSchemeSheet />
        </motion.div>
        <motion.div className={sheet} style={reduce ? {} : { y: frontY }}>
          <QuestionSheet />
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
