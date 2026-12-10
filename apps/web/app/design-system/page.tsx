import type { Metadata } from "next";

import { Chip, Code } from "@/components/ds/chip";
import { PressButton } from "@/components/ds/press-button";
import { SiteNav } from "@/components/ds/site-nav";

export const metadata: Metadata = {
  title: "Design system · School Wits",
  robots: { index: false, follow: false },
};

/**
 * The design system on one page: every token and component as it renders.
 * Not linked from the site. Keep it in step with styles/tokens.css and
 * docs/design/DESIGN.md: a new token or component appears here too.
 */
const COLOURS = [
  ["brand", "Actions, active state"],
  ["brand-edge", "Pressed-button edge"],
  ["brand-tint", "Quiet bars"],
  ["marker", "Filters, active markers"],
  ["ink", "Text"],
  ["ink-muted", "Secondary text"],
  ["line", "Rules"],
  ["edge", "Control borders"],
  ["chip", "Chip fill"],
  ["chip-edge", "Secondary edge"],
  ["ok", "Correct"],
  ["bad", "Wrong, error"],
] as const;

export default function DesignSystemPage() {
  return (
    <div className="min-h-full bg-page font-ui text-ink">
      <SiteNav />
      <main className="mx-auto max-w-5xl space-y-16 px-4 py-12 md:px-6">
        <header>
          <h1 className="text-4xl font-semibold tracking-tight">Design system</h1>
          <p className="mt-2 text-ink-muted">
            Tokens: <Code>apps/web/styles/tokens.css</Code>. Rules: <Code>docs/design/DESIGN.md</Code>.
          </p>
        </header>

        <section>
          <h2 className="text-xl font-semibold">Colour</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {COLOURS.map(([name, use]) => (
              <div key={name}>
                <div className="h-16 rounded-xl border border-line" style={{ background: `var(--${name})` }} />
                <p className="mt-2 font-code text-sm">{name}</p>
                <p className="text-sm text-ink-muted">{use}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Type</h2>
          <div className="mt-4 space-y-4">
            <p className="text-6xl font-semibold tracking-[-0.035em]">Display 60 / 600</p>
            <p className="text-4xl font-semibold tracking-tight">Heading 36 / 600</p>
            <p className="text-xl font-semibold">Title 20 / 700</p>
            <p className="max-w-[720px] text-[17px] leading-[1.55]">
              Question text 17 / 1.55. A car accelerates to 24{" "}m/s in 8.0{" "}s; its acceleration is
              3.0{" "}m/s<sup>2</sup>. Variables in italic: <i>v</i> = <i>u</i> + <i>at</i>.
            </p>
            <p className="text-ink-muted">Muted 16 / 400</p>
            <p>
              <Code>5054/22/M/J/25</Code> <Code className="text-ink-muted">[2]</Code> Mono for codes and marks only
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Buttons</h2>
          <p className="mt-1 text-ink-muted">Press them: the edge compresses.</p>
          <div className="mt-4 flex flex-wrap items-start gap-4">
            <PressButton>Primary</PressButton>
            <PressButton variant="secondary">Secondary</PressButton>
            <PressButton variant="quiet">Quiet</PressButton>
            <PressButton size="lg">Large primary</PressButton>
            <PressButton disabled>Disabled</PressButton>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Chips</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Chip selected>2025</Chip>
            <Chip>2024</Chip>
            <Chip>2023</Chip>
            <Chip disabled>2015</Chip>
          </div>
        </section>
      </main>
    </div>
  );
}
