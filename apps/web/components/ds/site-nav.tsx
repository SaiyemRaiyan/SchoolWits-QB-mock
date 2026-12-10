"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

import { PressLink } from "./press-button";

const LINKS = [
  { href: "/browse", label: "Browse" },
  { href: "/modules", label: "Modules" },
];

/**
 * The site's top bar on the design system. Not in the boards; built from
 * their rules: 56px tall on mobile, a hairline rule instead of a shadow,
 * primary colour only for the active link and the one action.
 */
export function SiteNav({ cta = { href: "/browse", label: "Start practising" } }: { cta?: { href: string; label: string } }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 font-ui transition-colors",
        scrolled || open ? "border-b border-line bg-page/90 backdrop-blur-md" : "border-b border-transparent bg-transparent",
      )}
    >
      <nav className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 md:h-16 md:px-6" aria-label="Main">
        <Link href="/" className="mr-auto flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-brand">
          <Image src="/img/logo.jpg" alt="" width={32} height={32} className="size-8 rounded-lg object-cover" priority />
          <span className="text-[17px] font-display font-semibold tracking-tight text-ink">School Wits</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => {
            const active = pathname?.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center rounded-lg px-4 text-[15px] font-semibold transition-colors",
                  active ? "text-brand" : "text-ink-muted hover:text-ink",
                )}
              >
                {l.label}
              </Link>
            );
          })}
          <PressLink href={cta.href} className="ml-3">
            {cta.label}
          </PressLink>
        </div>

        <button
          type="button"
          className="flex size-12 items-center justify-center rounded-lg text-brand md:hidden"
          aria-expanded={open}
          aria-controls="site-nav-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </nav>

      {open && (
        <div id="site-nav-menu" className="border-t border-line px-4 pt-2 pb-5 md:hidden">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex h-12 items-center text-lg font-semibold text-ink">
              {l.label}
            </Link>
          ))}
          <PressLink href={cta.href} size="lg" className="mt-3 w-full" onClick={() => setOpen(false)}>
            {cta.label}
          </PressLink>
        </div>
      )}
    </header>
  );
}
