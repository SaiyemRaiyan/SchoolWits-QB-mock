"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/browse", label: "Papers" },
  { href: "/modules", label: "Modules" },
];

/**
 * The top bar of the app pages (DesktopBrowse board): logo, the page's
 * search in the middle, Papers and Modules. 72px on desktop. The landing
 * page keeps SiteNav with its call to action; inside the app there is
 * nothing to sell, so no button.
 */
export function AppBar({ search }: { search?: ReactNode }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page font-ui">
      <div className="flex h-16 items-center gap-4 px-4 md:h-[72px] md:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-brand">
          <Image src="/img/logo.jpg" alt="" width={32} height={32} className="size-8 rounded-lg object-cover" priority />
          <span className="text-[17px] font-bold tracking-tight text-ink">School Wits</span>
        </Link>
        <div className="hidden min-w-0 flex-1 md:block md:max-w-md">{search}</div>
        <nav aria-label="Main" className="ml-auto flex items-center gap-1">
          {LINKS.map((l) => {
            const active = pathname?.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center rounded-lg px-3 text-[15px] font-semibold transition-colors",
                  active ? "text-brand" : "text-ink-muted hover:text-ink",
                )}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
