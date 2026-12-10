"use client";

import Image from "next/image";
import Link from "next/link";

const COLUMNS = [
  {
    title: "Practise",
    links: [
      { href: "/browse", label: "Browse papers" },
      { href: "/modules", label: "Modules" },
    ],
  },
  {
    title: "Inside every paper",
    links: [
      { href: "/browse", label: "Questions" },
      { href: "/browse", label: "Mark schemes" },
      { href: "/modules", label: "Worked solutions (coming soon)" },
    ],
  },
];

/**
 * The site footer: a dark band that closes every page. Not in the boards;
 * built from the tokens (ink ground, marker for focus, no shadows).
 */
export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="overflow-hidden bg-ink font-ui text-white">
      <div className="mx-auto max-w-6xl px-4 pt-16 md:px-6 md:pt-20">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-marker">
              <Image src="/img/logo.jpg" alt="" width={40} height={40} className="size-10 rounded-xl object-cover" />
              <span className="text-xl font-display font-semibold tracking-tight">School Wits</span>
            </Link>
            <p className="mt-4 max-w-xs leading-relaxed text-white/65">
              Cambridge past papers and mark schemes, as text you can search and read on any screen. Worked
              solutions coming soon.
            </p>
          </div>

          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="text-sm font-semibold text-white/50">{c.title}</p>
              <ul className="mt-4 space-y-1">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      className="inline-flex h-10 items-center text-[17px] font-medium text-white/90 transition-colors hover:text-marker focus-visible:outline-2 focus-visible:outline-marker"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* The wordmark, set large and cut by the bottom edge. */}
        <p
          aria-hidden="true"
          className="mt-16 -mb-[0.22em] text-[19vw] leading-[0.85] font-semibold tracking-[-0.06em] whitespace-nowrap text-white/[0.07] select-none md:text-[180px]"
        >
          School Wits
        </p>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-[13px] leading-relaxed text-white/55 md:flex-row md:items-center md:justify-between md:px-6">
          <p>
            © {year} School Wits. Cambridge, O Level, IGCSE and A Level are trademarks of Cambridge University
            Press &amp; Assessment; School Wits is not affiliated with Cambridge.
          </p>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex h-12 shrink-0 items-center gap-2 self-start rounded-lg px-3 font-semibold text-white/80 hover:text-marker focus-visible:outline-2 focus-visible:outline-marker md:self-auto"
          >
            Back to top
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5M6 11l6-6 6 6" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
