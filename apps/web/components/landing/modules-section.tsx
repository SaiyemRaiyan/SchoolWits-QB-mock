"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { useRef, type CSSProperties } from "react";

import { PressLink } from "@/components/ds/press-button";
import { ModuleCover } from "@/components/modules/module-cover";

import { useLandingData } from "./landing-data";
import { KineticText, Reveal } from "./motion";

/**
 * Section 5: modules. Covers are generated from the module's own data
 * (title, subject, a tint from its id), never images (DESIGN.md). The row
 * drifts sideways against the scroll.
 */
export function ModulesSection() {
  const { modules, ready } = useLandingData();
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const x = useTransform(scrollYProgress, [0, 1], ["6%", "-12%"]);
  const shown = modules.slice(0, 8);

  return (
    <section ref={ref} className="overflow-hidden bg-ink py-24 text-white md:py-32">
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <KineticText
          text="Topic packs, built from the bank"
          className="max-w-3xl text-4xl leading-[1.08] font-semibold tracking-[-0.03em] md:text-6xl"
        />
        <Reveal>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/70">
            Past papers stay free. Modules gather questions on one topic from many papers into a single
            set to practise.
          </p>
        </Reveal>
      </div>

      {ready && shown.length > 0 && (
        // Swipeable on a phone; on wide screens the row drifts instead.
        <div className="mt-14 snap-x scroll-px-4 overflow-x-auto pb-2 [scrollbar-width:none] md:overflow-visible">
        <motion.ul
          // The drift is for wide screens only: on a phone it would fight the swipe.
          style={reduce ? undefined : ({ "--drift": x } as unknown as CSSProperties)}
          className="flex w-max gap-5 px-4 md:translate-x-(--drift) md:px-[max(24px,calc((100vw-72rem)/2+24px))]"
        >
          {shown.map((m) => (
            <li key={m.id} className="w-[280px] shrink-0 snap-start md:w-[320px]">
              <Link href={`/modules?module=${m.id}`} className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-marker">
                <ModuleCover module={m} />
                <p className="mt-4 line-clamp-2 text-lg leading-snug font-semibold group-hover:underline">{m.title}</p>
                <p className="mt-1 text-sm text-white/60">
                  {m.subject}
                  {m.topicLabel ? ` · ${m.topicLabel}` : ""}
                </p>
              </Link>
            </li>
          ))}
        </motion.ul>
        </div>
      )}

      <div className="mx-auto mt-14 max-w-6xl px-4 md:px-6">
        <PressLink href="/modules" size="lg" variant="secondary">
          Explore modules
        </PressLink>
      </div>
    </section>
  );
}
