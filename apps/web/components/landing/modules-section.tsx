"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import { useRef } from "react";

import { PressLink } from "@/components/ds/press-button";
import type { Module } from "@/lib/api";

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
        <p className="text-[13px] font-semibold tracking-wide text-marker uppercase">Modules</p>
        <KineticText
          text="Topic packs, built from the bank."
          className="mt-4 max-w-3xl text-4xl leading-[1.08] font-extrabold tracking-[-0.03em] md:text-6xl"
        />
        <Reveal>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/70">
            Past papers stay free. Modules group questions by topic and add our own explanations, worked
            solutions and videos.
          </p>
        </Reveal>
      </div>

      {ready && shown.length > 0 && (
        // Swipeable on a phone; on wide screens the row drifts instead.
        <div className="mt-14 snap-x overflow-x-auto pb-2 [scrollbar-width:none] md:overflow-visible">
        <motion.ul
          style={reduce ? undefined : { x }}
          className="flex w-max gap-5 px-4 md:px-[max(24px,calc((100vw-72rem)/2+24px))]"
        >
          {shown.map((m) => (
            <li key={m.id} className="w-[280px] shrink-0 snap-start md:w-[320px]">
              <Link href="/modules" className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-marker">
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

/** A cover drawn from data: the subject and title on a tint picked from the id. */
export function ModuleCover({ module: m }: { module: Module }) {
  const hue = (m.id * 47) % 360;
  const price = m.premium && m.price > 0 ? `৳${m.price.toLocaleString()}` : "Free";
  return (
    <div
      className="relative flex aspect-[16/10] flex-col justify-between overflow-hidden rounded-2xl p-5 transition-transform duration-300 group-hover:-translate-y-1"
      style={{ background: `linear-gradient(140deg, hsl(${hue} 70% 62%), hsl(${(hue + 40) % 360} 75% 45%))` }}
    >
      <span className="self-start rounded-full bg-white/90 px-3 py-1 text-[13px] font-bold text-ink">{price}</span>
      <p className="line-clamp-3 text-2xl leading-tight font-extrabold tracking-tight text-white">{m.title}</p>
      <span aria-hidden="true" className="absolute -right-4 -bottom-8 font-code text-[120px] leading-none font-semibold text-white/15">
        {m.subject.slice(0, 2)}
      </span>
    </div>
  );
}
