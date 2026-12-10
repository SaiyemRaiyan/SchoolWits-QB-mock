import { SiteFooter } from "@/components/ds/site-footer";
import { SiteNav } from "@/components/ds/site-nav";
import { FinalCta } from "@/components/landing/closing";
import { Hero } from "@/components/landing/hero";
import { LandingDataProvider } from "@/components/landing/landing-data";
import { ModulesSection } from "@/components/landing/modules-section";
import { LandingMotion } from "@/components/landing/motion";
import { Statement } from "@/components/landing/statement";
import { SubjectsSection } from "@/components/landing/subjects-section";
import { ViewsStack } from "@/components/landing/views-stack";

/**
 * The landing page, on the design system (docs/design/DESIGN.md). It is the
 * one page allowed motion and depth; the app pages stay strict.
 *
 *   1 Hero        kinetic headline, subject picker, the 3D paper stack
 *   2 Statement   one sentence that fills in as you scroll
 *   3 Views       Question / Mark scheme / Worked solution cards stacking up
 *   4 Subjects    what is in the bank, by code
 *   5 Modules     topic packs with generated covers
 *   6 Final CTA
 */
export default function LandingPage() {
  return (
    <LandingMotion>
      <LandingDataProvider>
        <div className="min-h-full w-full bg-page font-ui text-ink [overflow-x:clip]">
          <SiteNav />
          <main>
            <Hero />
            <Statement />
            <ViewsStack />
            <SubjectsSection />
            <ModulesSection />
            <FinalCta />
          </main>
          <SiteFooter />
        </div>
      </LandingDataProvider>
    </LandingMotion>
  );
}
