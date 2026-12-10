"use client";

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
          <p className="mx-auto mt-6 max-w-lg text-lg text-ink-muted">Free past papers and mark schemes, with worked solutions coming soon. No account needed.</p>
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
