"use client";

import Image from "next/image";
import Link from "next/link";

import { PressLink } from "@/components/ds/press-button";

import { KineticText, Reveal } from "./motion";

/** Section 6: the last call to action. */
export function FinalCta() {
  return (
    <section className="bg-page py-24 md:py-36">
      <div className="mx-auto max-w-6xl px-4 text-center md:px-6">
        <KineticText
          text="Your next paper is one tap away."
          className="mx-auto max-w-4xl text-[44px] leading-[1.02] font-extrabold tracking-[-0.035em] text-ink sm:text-6xl lg:text-[84px]"
        />
        <Reveal delay={0.2}>
          <p className="mx-auto mt-6 max-w-lg text-lg text-ink-muted">Free past papers, mark schemes and worked solutions. No account needed.</p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <PressLink href="/browse" size="lg">
              Start practising
            </PressLink>
            <PressLink href="/modules" size="lg" variant="secondary">
              Explore modules
            </PressLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-page font-ui">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between md:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/img/logo.jpg" alt="" width={28} height={28} className="size-7 rounded-md object-cover" />
          <span className="font-bold text-ink">School Wits</span>
        </Link>
        <nav aria-label="Footer" className="flex gap-6 text-[15px] font-semibold text-ink-muted">
          <Link href="/browse" className="hover:text-ink">
            Browse
          </Link>
          <Link href="/modules" className="hover:text-ink">
            Modules
          </Link>
        </nav>
      </div>
      <p className="mx-auto max-w-6xl px-4 pb-10 text-[13px] leading-relaxed text-ink-muted md:px-6">
        Cambridge, O Level, IGCSE and A Level are trademarks of Cambridge University Press &amp; Assessment.
        School Wits is not affiliated with Cambridge.
      </p>
    </footer>
  );
}
