import type { Metadata } from "next";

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
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/config/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/* Structured data for search engines: the site, its search box (Browse
   reads ?q=), and who publishes it. */
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/browse?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "EducationalOrganization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/img/logo.jpg`,
    },
  ],
};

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
      <script
        type="application/ld+json"
        // Our own constant, not user input; < is escaped so it cannot close the tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }}
      />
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
